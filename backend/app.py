from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import os
import numpy as np
from PIL import Image
import segyio
import sys
import base64
from io import BytesIO

# Add processing modules path
sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'src_py'))
from processing import load_image_as_traces, convolve_traces_with_ricker, add_harmonic_noise

app = Flask(__name__)
CORS(app)

# Create folders for temporary files
UPLOAD_FOLDER = 'uploads'
OUTPUT_FOLDER = 'outputs'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

def save_segy(traces, dt, file_name, min_time=0, max_time=None, min_trace=1, max_trace=None):
    """Save traces to SEG-Y format"""
    n_time, n_traces = traces.shape
    
    if max_time is None or max_time == 0:
        max_time = n_time * dt
    if max_trace is None or max_trace == 0:
        max_trace = n_traces
    
    # Trim data by time and traces
    start_time_idx = max(0, int(min_time / dt))
    end_time_idx = min(n_time, int(max_time / dt))
    start_trace_idx = max(0, min_trace - 1)
    end_trace_idx = min(n_traces, max_trace)
    
    # Check if there's data to save
    if end_time_idx <= start_time_idx or end_trace_idx <= start_trace_idx:
        raise ValueError("No data to save with given parameters")
    
    traces_subset = traces[start_time_idx:end_time_idx, start_trace_idx:end_trace_idx]
    n_time_subset, n_traces_subset = traces_subset.shape
    
    # Check minimum sizes
    if n_time_subset <= 0 or n_traces_subset <= 0:
        raise ValueError("Data dimensions too small for SEG-Y file")
    
    spec = segyio.spec()
    spec.samples = np.arange(n_time_subset) * dt * 1000  # in milliseconds
    spec.tracecount = n_traces_subset
    spec.sorting = segyio.TraceSortingFormat.UNKNOWN_SORTING
    spec.format = segyio.SegySampleFormat.IBM_FLOAT_4_BYTE

    with segyio.create(filename=file_name, spec=spec) as f:
        f.bin[segyio.BinField.Interval] = int(dt * 1e06)  # in microseconds
        for i in range(f.tracecount):
            f.trace[i] = traces_subset[:, i]
            f.header[i][segyio.TraceField.CDP] = i + 1
            f.header[i][segyio.TraceField.TraceNumber] = i + 1
            f.header[i][segyio.TraceField.CDP_X] = int(i * 25)
            f.header[i][segyio.TraceField.CDP_Y] = 0

@app.route('/api/process', methods=['POST'])
def process_image():
    """Process image and convert to SEG-Y"""
    try:
        # Get parameters
        data = request.get_json()
        
        # Processing parameters
        dt = float(data.get('dt', 0.001))
        ricker_frequency = float(data.get('ricker_frequency', 30.0))
        use_convolution = data.get('use_convolution', True)
        
        # Noise parameters
        add_noise = data.get('add_noise', False)
        noise_level = float(data.get('noise_level', 0.25))
        noise_f_min = float(data.get('noise_f_min', 2.0))
        noise_f_max = float(data.get('noise_f_max', 80.0))
        n_harmonics = int(data.get('n_harmonics', 20))
        
        # SEG-Y export parameters
        min_time = float(data.get('min_time', 0.0))
        max_time = float(data.get('max_time', 0.0))  # 0 means use all time
        min_trace = int(data.get('min_trace', 1))
        max_trace = int(data.get('max_trace', 0))  # 0 means use all traces
        
        # Get image
        if 'image_url' in data and data['image_url']:
            # URL loading (not implemented yet)
            return jsonify({'error': 'URL loading not implemented yet'}), 400
        
        if 'image_data' not in data:
            return jsonify({'error': 'No image data provided'}), 400
        
        # Process base64 image
        image_data = data['image_data'].split(',')[1]  # Remove data:image/...;base64,
        image_bytes = base64.b64decode(image_data)
        image = Image.open(BytesIO(image_bytes))
        
        # Convert to grayscale and normalize
        image = image.convert('L')
        img_array = np.array(image, dtype=np.float32)
        img_array = img_array / 255.0
        img_array = 1.0 - img_array  # Invert
        
        # Apply Ricker wavelet convolution if needed
        if use_convolution:
            convolved_traces = convolve_traces_with_ricker(img_array, ricker_frequency, dt)
        else:
            convolved_traces = img_array
        
        # Add noise only if checkbox is enabled
        if add_noise:
            noisy_traces = add_harmonic_noise(
                convolved_traces,
                dt,
                noise_f_min,
                noise_f_max,
                noise_level,
                n_harmonics
            )
        else:
            noisy_traces = convolved_traces
        
        # Save result as image for display
        result_image = (1.0 - noisy_traces) * 255.0  # Invert back
        result_image = np.clip(result_image, 0, 255).astype(np.uint8)
        
        # Convert to base64 for sending
        result_pil = Image.fromarray(result_image)
        buffer = BytesIO()
        result_pil.save(buffer, format='PNG')
        result_base64 = base64.b64encode(buffer.getvalue()).decode()
        
        # Save SEG-Y file
        output_filename = f"processed_{np.random.randint(10000, 99999)}.sgy"
        output_path = os.path.join(app.config['OUTPUT_FOLDER'], output_filename)
        
        save_segy(noisy_traces, dt, output_path, min_time, max_time, min_trace, max_trace)
        
        return jsonify({
            'success': True,
            'result_image': f"data:image/png;base64,{result_base64}",
            'segy_filename': output_filename,
            'traces_info': {
                'n_time': noisy_traces.shape[0],
                'n_traces': noisy_traces.shape[1],
                'dt': dt,
                'total_time': noisy_traces.shape[0] * dt
            }
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/download/<filename>')
def download_file(filename):
    """Download SEG-Y file"""
    try:
        file_path = os.path.join(app.config['OUTPUT_FOLDER'], filename)
        if os.path.exists(file_path):
            return send_file(file_path, as_attachment=True)
        else:
            return jsonify({'error': 'File not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/health')
def health_check():
    return jsonify({'status': 'ok'})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)