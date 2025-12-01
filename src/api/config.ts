// API Configuration
// Backend runs behind nginx in container

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// Token storage keys
export const ACCESS_TOKEN_KEY = 'itu_tree_access_token';

