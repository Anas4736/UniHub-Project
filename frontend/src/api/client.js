import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,  // send HTTP-only session cookies
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Response interceptor — global error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status

    if (status === 401) {
      // Session expired — let AuthContext handle the redirect
      window.dispatchEvent(new CustomEvent('auth:unauthorized'))
    }

    if (status === 403) {
      // Forbidden — user is authenticated but lacks permission
      window.dispatchEvent(new CustomEvent('auth:forbidden'))
    }

    return Promise.reject(error)
  }
)

export default api
