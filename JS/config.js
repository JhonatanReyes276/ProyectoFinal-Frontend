const enMiComputador = ['localhost', '127.0.0.1'].includes(location.hostname);

export const API_URL = enMiComputador
    ? 'http://localhost:8080'
    : 'https://blank-space-api.onrender.com';