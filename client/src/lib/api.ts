const API_URL = import.meta.env.VITE_API_URL || '/api';

async function request(endpoint: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบว่า API เปิดอยู่');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'เกิดข้อผิดพลาด');
  }
  return data;
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),

  googleLogin: (credential: string) =>
    request('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  
  register: (data: { username: string; email: string; password: string; display_name?: string; phone?: string }) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  
  getMe: () => request('/auth/me'),
  
  updateProfile: (data: any) =>
    request('/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),

  forgotPassword: (email: string) =>
    request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),

  resetPassword: (data: { email: string; code: string; token: string; new_password: string }) =>
    request('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),

  getPublicStats: () => request('/stats/public'),

  // Credits
  getBalance: () => request('/credits/balance'),
  
  topUp: (amount: number) =>
    request('/credits/topup', { method: 'POST', body: JSON.stringify({ amount }) }),
  
  verifySlip: (formData: FormData) => {
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return fetch(`${API_URL}/credits/verify-slip`, {
      method: 'POST',
      headers,
      body: formData
    }).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'ตรวจสอบสลิปไม่สำเร็จ');
      }
      return data;
    });
  },
  
  getHistory: (page = 1) => request(`/credits/history?page=${page}`),
  
  withdraw: (amount: number, bankName: string, bankAccount: string, accountName: string, contactInfo: string) =>
    request('/credits/withdraw', { method: 'POST', body: JSON.stringify({ amount, bankName, bankAccount, accountName, contactInfo }) }),

  getSavedBankAccounts: () => request('/credits/bank-accounts'),
  saveBankAccount: (data: { bankName: string, bankAccount: string, accountName: string, contactInfo: string }) =>
    request('/credits/bank-accounts', { method: 'POST', body: JSON.stringify(data) }),
  deleteBankAccount: (id: number) =>
    request(`/credits/bank-accounts/${id}`, { method: 'DELETE' }),

  // Rooms
  getRooms: (params: Record<string, string> = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/rooms?${query}`);
  },
  
  getRoom: (id: string | number) => request(`/rooms/${id}`),
  
  createRoom: (data: any) =>
    request('/rooms', { method: 'POST', body: JSON.stringify(data) }),
  
  joinRoom: (id: number) =>
    request(`/rooms/${id}/join`, { method: 'POST' }),
  
  startMatch: (id: number) =>
    request(`/rooms/${id}/start`, { method: 'POST' }),
  
  submitResult: (id: number, result: string) =>
    request(`/rooms/${id}/result`, { method: 'POST', body: JSON.stringify({ result }) }),
  
  cancelRoom: (id: number) =>
    request(`/rooms/${id}/cancel`, { method: 'POST' }),
  
  uploadEvidence: (id: number, file_url: string) =>
    request(`/rooms/${id}/evidence`, { method: 'POST', body: JSON.stringify({ file_url }) }),

  // Notifications
  getNotifications: () => request('/notifications'),
  markNotificationsRead: () => request('/notifications/read', { method: 'PUT' }),

  // Admin
  getDashboard: () => request('/admin/dashboard'),
  getAdminRooms: (params: Record<string, string> = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/admin/rooms?${query}`);
  },
  getAdminUsers: () => request('/admin/users'),
  adjustUserCredits: (id: number, amount: number, note?: string) =>
    request(`/admin/users/${id}/adjust-credits`, { method: 'POST', body: JSON.stringify({ amount, note }) }),
  toggleUserBan: (id: number) =>
    request(`/admin/users/${id}/toggle-ban`, { method: 'POST' }),
  resolveDispute: (roomId: number, winner_id: string, note?: string) =>
    request(`/admin/rooms/${roomId}/resolve`, { method: 'POST', body: JSON.stringify({ winner_id, note }) }),
  getActivity: () => request('/admin/activity'),
  getAdminTransactions: (params: Record<string, string> = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/admin/transactions?${query}`);
  },
  approveWithdrawal: (id: number) =>
    request(`/admin/transactions/${id}/approve`, { method: 'POST' }),
  rejectWithdrawal: (id: number, note: string) =>
    request(`/admin/transactions/${id}/reject`, { method: 'POST', body: JSON.stringify({ note }) }),
  getAdminUserDetails: (id: number) =>
    request(`/admin/users/${id}/details`),
};
