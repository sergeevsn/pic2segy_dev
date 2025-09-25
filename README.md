# pic2segy - Image to Seismic Data SEG-Y Converter

🚀 **Production-ready** web application for converting images (PNG, JPG, BMP) to seismic data in SEG-Y format.

## ✨ Features

- 📤 Upload custom images via drag & drop or file selection
- 🎨 Convert images to grayscale with normalization
- ⚡ Process data using Ricker wavelet convolution (configurable frequency)
- 🔊 Add harmonic noise (microseisms) for realism
- 👁️ Display original and processed images
- 💾 Export results to SEG-Y format with configurable parameters
- 🔒 Security and input data validation
- 📊 Monitoring and logging
- 🐳 Docker containerization

## 🛠 Technology Stack

- **Backend**: Python + Flask + Gunicorn + segyio + scipy + PIL
- **Frontend**: Vanilla JS + Tailwind CSS
- **Web Server**: Nginx
- **System**: systemd for auto-start

## 🚀 Local Development

### Quick Start
start backend and frontend servers in separate terminals

```bash


**Terminal 1 - Backend:**
```bash
./start_backend.sh
```

**Terminal 2 - Frontend:**
```bash
./start_frontend.sh
```

### Access the Application

1. Open your browser and go to `http://localhost:3000`
2. The frontend will automatically connect to the backend API
3. Upload an image and start processing!

### Development Notes

- Backend runs on port 5000 with Flask debug mode
- Frontend runs on port 3000 with Python HTTP server
- Both services must be running for full functionality
- Backend API endpoints:
  - `GET /api/health` - Health check
  - `POST /api/process` - Process images
  - `GET /api/download/<filename>` - Download SEG-Y files

## Usage

1. Open the web application in your browser
2. Upload an image by dragging the file to the upload area or clicking "Select File"
3. Configure processing parameters:
   - **Time step (dt)**: temporal resolution in seconds
   - **Ricker frequency**: frequency of seismic impulse in Hz
   - **Noise parameters**: level and frequency range of added noise
   - **Export parameters**: time and trace range for SEG-Y file
4. Click "Process Image"
5. Review the result and download the SEG-Y file

## Processing Parameters

### Main Parameters
- **dt**: time step in seconds (default 0.001)
- **Ricker frequency**: frequency of seismic impulse in Hz (default 30)
- **Convolution**: enable/disable Ricker wavelet convolution

### Noise Parameters
- **Noise level**: percentage of signal RMS (default 25%)
- **f_min, f_max**: noise frequency range in Hz (default 2-80 Hz)
- **Number of harmonics**: number of random harmonics in noise (default 20)

### SEG-Y Export Parameters
- **Start/end time**: time range for export
- **Start/end trace**: trace range for export