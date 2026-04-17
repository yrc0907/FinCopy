param(
    [string]$PythonPath = ".\.venv\Scripts\python.exe"
)

$ErrorActionPreference = "Stop"

$venvPython = Resolve-Path $PythonPath

Write-Host "Using Python:" $venvPython
Write-Host "If CUDA torch is not installed yet, run install-transnetv2-cuda.ps1 first."

& $venvPython -m pip install --upgrade pip
& $venvPython -m pip install easyocr openai-whisper

Write-Host "OCR and ASR dependencies installed."
