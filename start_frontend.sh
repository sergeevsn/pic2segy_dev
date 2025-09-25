#!/bin/bash

# Start frontend development server
echo "Starting frontend development server..."

# Change to frontend directory
cd frontend

# Start Python HTTP server on port 3000
echo "Frontend server starting on http://localhost:3000"
python3 -m http.server 3000
