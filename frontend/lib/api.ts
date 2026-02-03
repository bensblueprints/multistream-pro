const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface ApiOptions {
  method?: string;
  body?: any;
  headers?: Record<string, string>;
}

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  getToken(): string | null {
    if (this.token) return this.token;
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('token');
    }
    return this.token;
  }

  async request<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
    const { method = 'GET', body, headers = {} } = options;

    const token = this.getToken();
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...headers
    };

    if (token) {
      requestHeaders['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers: requestHeaders,
      body: body ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Request failed');
    }

    return response.json();
  }

  // Auth
  async register(email: string, password: string, name?: string) {
    const data = await this.request<{ user: any; token: string }>('/api/auth/register', {
      method: 'POST',
      body: { email, password, name }
    });
    this.setToken(data.token);
    return data;
  }

  async login(email: string, password: string) {
    const data = await this.request<{ user: any; token: string }>('/api/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    this.setToken(data.token);
    return data;
  }

  async logout() {
    this.setToken(null);
  }

  async getMe() {
    return this.request<{ user: any }>('/api/auth/me');
  }

  async regenerateStreamKey() {
    return this.request<{ streamKey: string }>('/api/auth/stream-key/regenerate', {
      method: 'POST'
    });
  }

  // Stream
  async getStreamKey() {
    return this.request<{ rtmpUrl: string; streamKey: string }>('/api/stream/key');
  }

  async getStreamStatus() {
    return this.request<any>('/api/stream/status');
  }

  async stopStream() {
    return this.request('/api/stream/stop', { method: 'POST' });
  }

  async getStreamHealth() {
    return this.request<any>('/api/stream/health');
  }

  async getStreamHistory(limit = 10, offset = 0) {
    return this.request<{ events: any[]; total: number }>(`/api/stream/history?limit=${limit}&offset=${offset}`);
  }

  // Destinations
  async getDestinations() {
    return this.request<{ destinations: any[] }>('/api/destinations');
  }

  async createDestination(data: {
    name: string;
    platform: string;
    streamKey: string;
    rtmpUrl?: string;
  }) {
    return this.request<{ destination: any }>('/api/destinations', {
      method: 'POST',
      body: data
    });
  }

  async updateDestination(id: string, data: Partial<{
    name: string;
    streamKey: string;
    rtmpUrl: string;
    isEnabled: boolean;
  }>) {
    return this.request<{ destination: any }>(`/api/destinations/${id}`, {
      method: 'PATCH',
      body: data
    });
  }

  async deleteDestination(id: string) {
    return this.request(`/api/destinations/${id}`, { method: 'DELETE' });
  }

  async testDestination(id: string) {
    return this.request<{ success: boolean; message: string }>(`/api/destinations/${id}/test`, {
      method: 'POST'
    });
  }

  // Connections
  async getConnections() {
    return this.request<{ connections: any[] }>('/api/connections');
  }

  async getAuthUrl(platform: string) {
    return this.request<{ authUrl: string }>(`/api/connections/${platform}/auth`);
  }

  async startOAuth(platform: string) {
    return this.request<{ authUrl: string }>(`/api/connections/${platform}/oauth`);
  }

  async disconnectPlatform(platform: string) {
    return this.request(`/api/connections/${platform}`, { method: 'DELETE' });
  }

  async deleteConnection(id: string) {
    return this.request(`/api/connections/${id}`, { method: 'DELETE' });
  }

  // Analytics
  async getLiveAnalytics() {
    return this.request<any>('/api/analytics/live');
  }

  async getAnalytics(timeRange: '7d' | '30d' | '90d' = '30d') {
    return this.request<any>(`/api/analytics?range=${timeRange}`);
  }

  async getAnalyticsHistory(startDate?: string, endDate?: string) {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    return this.request<any>(`/api/analytics/history?${params}`);
  }

  // User Profile
  async updateProfile(data: { name: string; email: string }) {
    return this.request<{ user: any }>('/api/auth/profile', {
      method: 'PATCH',
      body: data
    });
  }

  async changePassword(data: { currentPassword: string; newPassword: string }) {
    return this.request('/api/auth/password', {
      method: 'POST',
      body: data
    });
  }

  async deleteAccount() {
    return this.request('/api/auth/account', { method: 'DELETE' });
  }
}

export const api = new ApiClient();
