#!/bin/bash

echo "Starting pic2segy backend..."

# Change to backend directory
cd backend

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "Error: Python3 not found. Install Python 3.8+ and try again."
    exit 1
fi

# Check if pip is installed
if ! command -v pip3 &> /dev/null; then
    echo "Error: pip3 not found. Install pip and try again."
    exit 1
fi

# Activate virtual environment
echo "Activating virtual environment..."
source .venv/bin/activate

# Install dependencies
echo "Installing Python dependencies..."
pip install -r requirements.txt

# Create necessary directories
mkdir -p uploads outputs

# Start Flask application
echo "Starting Flask server on http://localhost:5000"
python app.py
