# 🚀 INSTRUCCIONES DE DESPLIEGUE - FRONTENIS APP

## 📦 ARCHIVOS GENERADOS
- `frontenis-web-production.tar.gz` - Aplicación web completa
- `dist/` - Carpeta con todos los archivos web

## 🌐 PASO 1: DESPLEGAR FRONTEND (WEB APP)

### OPCIÓN A: NETLIFY (RECOMENDADO)
1. Ve a https://netlify.com
2. Regístrate con email o GitHub
3. Haz clic en "Sites" → "Add new site" → "Deploy manually"
4. Descomprime `frontenis-web-production.tar.gz`
5. Arrastra la carpeta `dist/` completa a Netlify
6. ¡Tu app estará online inmediatamente!

### OPCIÓN B: VERCEL
1. Ve a https://vercel.com
2. Regístrate y haz clic en "Add New" → "Project"
3. Sube la carpeta `dist/`

### OPCIÓN C: GitHub Pages
1. Crea un repositorio en GitHub
2. Sube todos los archivos de `dist/` al repositorio
3. Ve a Settings → Pages → Source: Deploy from branch → main
4. Tu app estará en `https://tuusuario.github.io/turepositorio`

## 🔧 PASO 2: DESPLEGAR BACKEND (OBLIGATORIO)

Tu frontend necesita un backend funcionando. Opciones:

### OPCIÓN A: Railway (Más fácil)
1. Ve a https://railway.app
2. Conecta tu cuenta de GitHub
3. Crea un nuevo proyecto
4. Sube la carpeta `backend/`
5. Railway detectará automáticamente que es FastAPI
6. Añade variable de entorno: `MONGO_URL=tu_mongodb_connection_string`

### OPCIÓN B: Render (Gratis)
1. Ve a https://render.com
2. Conecta GitHub y selecciona tu repositorio
3. Crea un "Web Service"
4. Configuración:
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn server:app --host 0.0.0.0 --port $PORT`

## 📊 PASO 3: MONGODB EN LA NUBE

### MongoDB Atlas (Recomendado - Gratis)
1. Ve a https://mongodb.com/atlas
2. Crea cuenta y clúster gratuito
3. Obtén tu connection string
4. Úsala como `MONGO_URL` en tu backend

## 🔗 PASO 4: CONECTAR FRONTEND Y BACKEND

1. Una vez desplegado el backend, tendrás una URL (ej: `https://tu-app.railway.app`)
2. Actualiza el archivo `.env` del frontend:
   ```
   EXPO_PUBLIC_BACKEND_URL=https://tu-backend-url.com
   ```
3. Regenera el frontend con: `npx expo export --platform web`
4. Sube nuevamente a Netlify/Vercel

## ✅ VERIFICACIÓN FINAL

1. ✅ Frontend desplegado y accesible
2. ✅ Backend desplegado y respondiendo
3. ✅ MongoDB conectado y funcionando
4. ✅ Frontend puede comunicarse con backend
5. ✅ Todas las funciones de la app operativas

## 🔧 SOLUCIÓN DE PROBLEMAS

### Si la app no carga:
- Verifica que el backend esté activo
- Revisa que la URL del backend sea correcta
- Comprueba la consola del navegador para errores

### Si no hay datos:
- Verifica la conexión a MongoDB
- Asegúrate de que las variables de entorno estén configuradas

## 📱 COMPARTIR TU APP

Una vez desplegada, tu app tendrá URLs como:
- **Netlify**: `https://app-name.netlify.app`
- **Vercel**: `https://app-name.vercel.app`
- **GitHub Pages**: `https://usuario.github.io/repo-name`

¡Compártela con tus amigos para gestionar sus partidos de Frontenis!

## 🆘 SOPORTE

Si tienes problemas:
1. Revisa los logs del backend en Railway/Render
2. Abre la consola del navegador (F12) para ver errores del frontend
3. Verifica que MongoDB esté recibiendo conexiones