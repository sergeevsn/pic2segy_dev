// Основной JavaScript файл для pic2segy приложения
class Pic2SegyApp {
    constructor() {
        this.originalImage = null;
        this.processedImage = null;
        this.isProcessing = false;
        this.parameters = {
            dt: 0.001,
            ricker_frequency: 30.0,
            use_convolution: true,
            add_noise: false,
            noise_level: 0.25,
            noise_f_min: 2.0,
            noise_f_max: 80.0,
            n_harmonics: 20,
            min_time: 0.0,
            max_time: 0.0,
            min_trace: 1,
            max_trace: 0
        };
        this.tracesInfo = null;
        this.segyFilename = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updateUI();
        
        // Инициализация состояния параметров
        this.toggleRickerParameters(this.parameters.use_convolution);
        this.toggleNoiseParameters(this.parameters.add_noise);
    }

    setupEventListeners() {
        // Загрузка изображений
        const fileInput = document.getElementById('file-input');
        const selectFileBtn = document.getElementById('select-file-btn');
        const dropZone = document.getElementById('drop-zone');

        selectFileBtn.addEventListener('click', () => {
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            this.handleFileSelect(e);
        });

        dropZone.addEventListener('click', () => {
            fileInput.click();
        });

        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });

        dropZone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
            this.handleFileDrop(e);
        });

        // Параметры
        this.setupParameterListeners();

        // Кнопки управления
        const processBtn = document.getElementById('process-btn');
        const downloadBtn = document.getElementById('download-btn');

        processBtn.addEventListener('click', () => {
            this.handleProcess();
        });

        downloadBtn.addEventListener('click', () => {
            this.handleDownload();
        });
    }

    setupParameterListeners() {
        const parameterIds = [
            'dt', 'ricker-frequency', 'use-convolution', 'add-noise', 'noise-level',
            'noise-f-min', 'noise-f-max', 'n-harmonics', 'min-time',
            'max-time', 'min-trace', 'max-trace'
        ];

        parameterIds.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('input', (e) => {
                    this.updateParameter(id, e.target.value, e.target.type);
                });
            }
        });
    }

    updateParameter(id, value, type) {
        const parameterMap = {
            'dt': 'dt',
            'ricker-frequency': 'ricker_frequency',
            'use-convolution': 'use_convolution',
            'add-noise': 'add_noise',
            'noise-level': 'noise_level',
            'noise-f-min': 'noise_f_min',
            'noise-f-max': 'noise_f_max',
            'n-harmonics': 'n_harmonics',
            'min-time': 'min_time',
            'max-time': 'max_time',
            'min-trace': 'min_trace',
            'max-trace': 'max_trace'
        };

        const paramKey = parameterMap[id];
        if (paramKey) {
            let processedValue = value;
            
            if (type === 'number') {
                processedValue = parseFloat(value);
            } else if (type === 'checkbox') {
                processedValue = document.getElementById(id).checked;
            } else if (id === 'noise-level') {
                processedValue = parseFloat(value) / 100;
            }

            this.parameters[paramKey] = processedValue;
            
            // Показать/скрыть параметры шума
            if (id === 'add-noise') {
                this.toggleNoiseParameters(processedValue);
            }
            
            // Показать/скрыть параметры Рикера
            if (id === 'use-convolution') {
                this.toggleRickerParameters(processedValue);
            }
            
            this.updateUI();
        }
    }

    toggleNoiseParameters(show) {
        const noiseParameters = document.getElementById('noise-parameters');
        if (noiseParameters) {
            if (show) {
                noiseParameters.classList.remove('hidden');
            } else {
                noiseParameters.classList.add('hidden');
            }
        }
    }

    toggleRickerParameters(show) {
        const rickerParameters = document.getElementById('ricker-parameters');
        if (rickerParameters) {
            if (show) {
                rickerParameters.classList.remove('hidden');
            } else {
                rickerParameters.classList.add('hidden');
            }
        }
    }

    handleFileSelect(event) {
        const file = event.target.files[0];
        if (file) {
            this.loadImage(file);
        }
    }

    handleFileDrop(event) {
        const file = event.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            this.loadImage(file);
        }
    }

    loadImage(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            this.originalImage = e.target.result;
            this.processedImage = null;
            this.tracesInfo = null;
            this.segyFilename = null;
            this.updateUI();
        };
        reader.readAsDataURL(file);
    }

    async handleProcess() {
        if (!this.originalImage) return;

        this.isProcessing = true;
        this.updateUI();

        try {
            const response = await fetch('http://localhost:5000/api/process', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    image_data: this.originalImage,
                    ...this.parameters
                }),
            });

            const result = await response.json();
            
            if (result.success) {
                this.processedImage = result.result_image;
                this.tracesInfo = result.traces_info;
                this.segyFilename = result.segy_filename;
                this.showNotification('Обработка завершена успешно!', 'success');
            } else {
                this.showNotification(`Ошибка обработки: ${result.error}`, 'error');
            }
        } catch (error) {
            this.showNotification(`Ошибка: ${error.message}`, 'error');
        } finally {
            this.isProcessing = false;
            this.updateUI();
        }
    }

    handleDownload() {
        if (this.segyFilename) {
            window.open(`http://localhost:5000/api/download/${this.segyFilename}`, '_blank');
        }
    }

    updateUI() {
        this.updateImageDisplay();
        this.updateButtons();
        this.updateTracesInfo();
    }

    updateImageDisplay() {
        const originalImage = document.getElementById('original-image');
        const originalPlaceholder = document.getElementById('original-image-placeholder');
        const processedImage = document.getElementById('processed-image');
        const processedPlaceholder = document.getElementById('processed-image-placeholder');

        if (this.originalImage) {
            originalImage.src = this.originalImage;
            originalImage.classList.remove('hidden');
            originalPlaceholder.classList.add('hidden');
        } else {
            originalImage.classList.add('hidden');
            originalPlaceholder.classList.remove('hidden');
        }

        if (this.processedImage) {
            processedImage.src = this.processedImage;
            processedImage.classList.remove('hidden');
            processedPlaceholder.classList.add('hidden');
        } else {
            processedImage.classList.add('hidden');
            processedPlaceholder.classList.remove('hidden');
        }
    }

    updateButtons() {
        const processBtn = document.getElementById('process-btn');
        const downloadBtn = document.getElementById('download-btn');

        // Кнопка обработки
        if (this.originalImage && !this.isProcessing) {
            processBtn.disabled = false;
            processBtn.className = 'w-full py-3 px-4 rounded-md font-medium transition-colors bg-blue-500 text-white hover:bg-blue-600';
            processBtn.textContent = 'Обработать изображение';
        } else if (this.isProcessing) {
            processBtn.disabled = true;
            processBtn.className = 'w-full py-3 px-4 rounded-md font-medium transition-colors bg-gray-300 text-gray-500 cursor-not-allowed';
            processBtn.innerHTML = `
                <div class="flex items-center justify-center">
                    <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Обработка...
                </div>
            `;
        } else {
            processBtn.disabled = true;
            processBtn.className = 'w-full py-3 px-4 rounded-md font-medium transition-colors bg-gray-300 text-gray-500 cursor-not-allowed';
            processBtn.textContent = 'Обработать изображение';
        }

        // Кнопка скачивания
        if (this.processedImage) {
            downloadBtn.disabled = false;
            downloadBtn.className = 'w-full py-3 px-4 rounded-md font-medium transition-colors bg-green-500 text-white hover:bg-green-600';
        } else {
            downloadBtn.disabled = true;
            downloadBtn.className = 'w-full py-3 px-4 rounded-md font-medium transition-colors bg-gray-300 text-gray-500 cursor-not-allowed';
        }
    }

    updateTracesInfo() {
        const tracesInfoDiv = document.getElementById('traces-info');
        
        if (this.tracesInfo) {
            tracesInfoDiv.classList.remove('hidden');
            
            document.getElementById('n-time').textContent = this.tracesInfo.n_time;
            document.getElementById('n-traces').textContent = this.tracesInfo.n_traces;
            document.getElementById('dt-info').textContent = `${this.tracesInfo.dt} с`;
            document.getElementById('total-time').textContent = `${this.tracesInfo.total_time.toFixed(3)} с`;
        } else {
            tracesInfoDiv.classList.add('hidden');
        }
    }

    showNotification(message, type = 'info') {
        // Удаляем существующие уведомления
        const existingNotifications = document.querySelectorAll('.notification');
        existingNotifications.forEach(notification => notification.remove());

        // Создаем новое уведомление
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Показываем уведомление
        setTimeout(() => {
            notification.classList.add('show');
        }, 100);
        
        // Убираем уведомление через 3 секунды
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 3000);
    }
}

// Инициализация приложения при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    new Pic2SegyApp();
});

