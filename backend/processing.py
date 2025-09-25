import numpy as np
from scipy.signal import convolve
from PIL import Image

def ricker_wavelet(f, dt, length=0.5):
    t = np.arange(-length/2, length/2, dt)
    p = (np.pi * f * t) ** 2
    w = (1 - 2 * p) * np.exp(-p)
    return t, w

def load_image_as_traces(image_path):
    img = Image.open(image_path).convert('L')
    img_array = np.array(img, dtype=np.float32)
    img_array = img_array / 255.0
    img_array = 1.0 - img_array
    return img_array

def convolve_traces_with_ricker(traces, f, dt):
    _, ricker = ricker_wavelet(f, dt)
    n_traces = traces.shape[1]
    convolved_traces = np.zeros_like(traces)
    
    for i in range(n_traces):
        trace = traces[:, i]
        convolved = convolve(trace, ricker, mode='same')
        convolved_traces[:, i] = convolved
    
    return convolved_traces

def add_harmonic_noise(traces, dt, f_min, f_max, noise_level, n_harmonics=20, seed=42):
    """
    Applies INCOHERENT harmonic noise (microseisms) to traces.
    Each trace receives independent noise.
    
    Parameters:
        traces: 2D array (n_time, n_traces)
        dt: time step (s)
        f_min, f_max: noise frequency range (Hz)
        noise_level: noise level relative to signal RMS
        n_harmonics: number of random harmonics
        seed: for reproducibility
    
    Returns:
        noisy_traces: traces with applied noise
    """
    np.random.seed(seed)
    n_time, n_traces = traces.shape
    t = np.arange(n_time) * dt

    # Signal RMS
    signal_rms = np.sqrt(np.mean(traces**2))
    target_noise_rms = noise_level * signal_rms

    # Generate separate noise for each trace
    noise = np.zeros((n_time, n_traces))

    for trace_idx in range(n_traces):
        trace_noise = np.zeros(n_time)
        for _ in range(n_harmonics):
            f = np.random.uniform(f_min, f_max)
            phi = np.random.uniform(0, 2 * np.pi)
            # Random amplitude for each harmonic (for diversity)
            amp = np.random.uniform(0.8, 1.2)
            harmonic = amp * np.sin(2 * np.pi * f * t + phi)
            trace_noise += harmonic
        noise[:, trace_idx] = trace_noise

    # Normalize noise by RMS (across entire array)
    noise_rms = np.sqrt(np.mean(noise**2))
    if noise_rms > 0:
        noise *= target_noise_rms / noise_rms

    noisy_traces = traces + noise

    print(f"🔊 Added INCOHERENT harmonic noise: {n_harmonics} harmonics in [{f_min}-{f_max}] Hz, level = {noise_level*100:.1f}% of signal RMS")
    return noisy_traces
