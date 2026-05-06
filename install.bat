@echo off
echo ============================================
echo   INSTALADOR SISTEMA PENITENCIARIO
echo ============================================
echo.

echo PASO 1: Verificando Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js no está instalado. Descárgalo desde https://nodejs.org/
    pause
    exit /b 1
)
echo ✅ Node.js encontrado
echo.

echo PASO 2: Instalando dependencias del backend...
cd backend
if exist node_modules (
    echo ✅ Dependencias ya instaladas
) else (
    echo Instalando dependencias...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ Error instalando dependencias
        pause
        exit /b 1
    )
    echo ✅ Dependencias instaladas correctamente
)
echo.

echo PASO 3: Verificando XAMPP...
echo.
echo IMPORTANTE: Asegúrate de que XAMPP esté ejecutándose
echo.
echo Instrucciones para configurar la base de datos:
echo 1. Abre XAMPP Control Panel
echo 2. Inicia Apache y MySQL
echo 3. Ve a http://localhost/phpmyadmin
echo 4. Crea una base de datos llamada: sistema_penitenciario
echo 5. Importa el archivo: backend/database.sql
echo.

echo PASO 4: Probando conexión...
echo.
echo Ejecutando servidor para verificar conexión...
echo (Presiona Ctrl+C para detener después de verificar)
echo.
npm start