/**
 * API 工具函数
 * 处理所有后端API请求
 */

// 自动检测API地址：开发环境使用当前主机，生产环境可配置
const getApiBase = () => {
  // 优先使用环境变量
  const envApiUrl = import.meta.env.VITE_API_URL;
  if (envApiUrl) {
    return envApiUrl;
  }

  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8000/api';
    }
  }

  return '/api';
};

export const API_BASE = getApiBase();

const getToken = () => {
  try {
    const storeData = localStorage.getItem('nexai-storage');
    if (storeData) {
      const store = JSON.parse(storeData);
      if (store?.state?.token) {
        return store.state.token;
      }
    }
  } catch (error) {
    console.warn('Failed to read auth token from storage:', error);
  }

  return null;
};

// 创建请求头
const getHeaders = (includeAuth = true) => {
  const headers = {
    'Content-Type': 'application/json',
  };
  
  if (includeAuth) {
    const token = getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  
  return headers;
};

// ==================== 对话存储API ====================

/**
 * 上传图片到MinIO
 * @param {string} imageData - base64格式的图片数据
 * @param {string} folder - 存储文件夹（默认：images）
 * @returns {Promise<string>} 图片URL
 */
export const uploadImage = async (imageData, folder = 'images') => {
  try {
    const response = await fetch(`${API_BASE}/upload-image`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ image_data: imageData, folder })
    });
    
    const data = await response.json();
    
    if (data.status === 'success') {
      return data.url;
    } else {
      throw new Error(data.detail || '图片上传失败');
    }
  } catch (error) {
    throw error;
  }
};

/**
 * 上传视频到对象存储
 * @param {File} file - 视频文件
 * @returns {Promise<string>} 视频URL
 */
export const uploadVideo = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  const headers = {};
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/upload-video`, {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await response.json();
  if (!response.ok || data.status !== 'success') {
    throw new Error(data.detail || '视频上传失败');
  }

  return data.url;
};

/**
 * 保存对话
 * @param {object} conversation - 对话数据
 * @returns {Promise<object>} 响应数据
 */
export const saveConversation = async (conversation) => {
  try {
    const response = await fetch(`${API_BASE}/save-conversation`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(conversation)
    });
    
    const data = await response.json();
    
    if (data.status === 'success') {
      return data;
    } else {
      throw new Error(data.detail || '保存对话失败');
    }
  } catch (error) {
    throw error;
  }
};

/**
 * 获取对话列表
 * @returns {Promise<Array>} 对话列表
 */
export const getConversations = async () => {
  try {
    const response = await fetch(`${API_BASE}/conversations`, {
      method: 'GET',
      headers: getHeaders()
    });
    
    const data = await response.json();
    
    if (data.status === 'success') {
      return data.conversations;
    } else {
      throw new Error(data.detail || '获取对话列表失败');
    }
  } catch (error) {
    throw error;
  }
};

/**
 * 获取单个对话详情
 * @param {string} conversationId - 对话ID
 * @returns {Promise<object>} 对话数据
 */
export const getConversation = async (conversationId) => {
  try {
    const response = await fetch(`${API_BASE}/conversation/${conversationId}`, {
      method: 'GET',
      headers: getHeaders()
    });
    
    const data = await response.json();
    
    if (data.status === 'success') {
      return data.conversation;
    } else {
      throw new Error(data.detail || '获取对话失败');
    }
  } catch (error) {
    throw error;
  }
};

/**
 * 删除对话
 * @param {string} conversationId - 对话ID
 * @returns {Promise<object>} 响应数据
 */
export const deleteConversation = async (conversationId) => {
  try {
    const response = await fetch(`${API_BASE}/conversation/${conversationId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    
    const data = await response.json();
    
    if (data.status === 'success') {
      return data;
    } else {
      throw new Error(data.detail || '删除对话失败');
    }
  } catch (error) {
    throw error;
  }
};

// ==================== 用户认证API ====================
// ========== 认证API ==========

export const authAPI = {
  // 注册
  register: async (username, password) => {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: getHeaders(false),
      body: JSON.stringify({ username, password }),
    });
    return response.json();
  },

  // 登录
  login: async (username, password) => {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: getHeaders(false),
      body: JSON.stringify({ username, password }),
    });
    return response.json();
  },

  // 获取当前用户
  getMe: async () => {
    const response = await fetch(`${API_BASE}/auth/me`, {
      headers: getHeaders(),
    });
    return response.json();
  },

  // 登出
  logout: async () => {
    const response = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return response.json();
  },
};

// ========== Nano Banana Pro API ==========

export const nanoBananaAPI = {
  generate: async (prompt, image = null) => {
    const response = await fetch(`${API_BASE}/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        prompt,
        image,
        resolution: '1k',
        task_type: 'general',
      }),
    });
    return response.json();
  },

  ocr: async (image) => {
    const response = await fetch(`${API_BASE}/ocr`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ image }),
    });
    return response.json();
  },

  removeBg: async (image) => {
    const response = await fetch(`${API_BASE}/remove-bg`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ image }),
    });
    return response.json();
  },
};

// ========== LibLib AI API ==========

export const liblibAPI = {
  // 上传图片
  uploadImage: async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    const token = getToken();
    const response = await fetch(`${API_BASE}/liblib/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });
    return response.json();
  },

  // 提交生图任务
  generate: async (workflowId, inputImage, refImage1 = null, refImage2 = null, prompt = '') => {
    const response = await fetch(`${API_BASE}/liblib/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        workflowId,
        inputImage,
        refImage1,
        refImage2,
        prompt,
      }),
    });
    return response.json();
  },

  // 查询任务状态
  getStatus: async (generateUuid) => {
    const response = await fetch(`${API_BASE}/liblib/status`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ generateUuid }),
    });
    return response.json();
  },
};

// ========== 用户API ==========

export const userAPI = {
  // 获取积分
  getBalance: async () => {
    const response = await fetch(`${API_BASE}/user/balance`, {
      headers: getHeaders(),
    });
    return response.json();
  },

  // 获取使用记录
  getLogs: async (limit = 50) => {
    const response = await fetch(`${API_BASE}/user/logs?limit=${limit}`, {
      headers: getHeaders(),
    });
    return response.json();
  },
};

// ========== 管理员API ==========

export const adminAPI = {
  // 添加用户
  addUser: async (username, password, local_quota = 1000, is_unlimited = false) => {
    const response = await fetch(`${API_BASE}/admin/user/add`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        username,
        password,
        local_quota,
        is_unlimited,
      }),
    });
    return response.json();
  },

  // 更新用户
  updateUser: async (user_id, local_balance = null, is_unlimited = null) => {
    const response = await fetch(`${API_BASE}/admin/user/update`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        user_id,
        local_balance,
        is_unlimited,
      }),
    });
    return response.json();
  },

  // 获取所有用户
  listUsers: async () => {
    const response = await fetch(`${API_BASE}/admin/users`, {
      headers: getHeaders(),
    });
    return response.json();
  },

  // 获取所有记录
  listLogs: async (limit = 100) => {
    const response = await fetch(`${API_BASE}/admin/logs?limit=${limit}`, {
      headers: getHeaders(),
    });
    return response.json();
  },

  // 删除用户
  deleteUser: async (user_id) => {
    const response = await fetch(`${API_BASE}/admin/user/delete/${user_id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return response.json();
  },
};

// ========== 项目管理API ==========

export const projectAPI = {
  // 保存项目
  saveProject: async (projectId, name, thumbnailData, canvasData, stateData) => {
    const response = await fetch(`${API_BASE}/projects/save`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        project_id: projectId,
        name: name,
        thumbnail_data: thumbnailData,
        canvas_data: canvasData,
        state_data: stateData,
      }),
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Save project failed:', response.status, errorText);
      throw new Error(`保存失败 (${response.status}): ${errorText}`);
    }
    
    return response.json();
  },

  // 获取所有项目列表
  getProjects: async () => {
    const response = await fetch(`${API_BASE}/projects`, {
      headers: getHeaders(),
      cache: 'no-store',
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Get projects failed:', response.status, errorText);
      throw new Error(`获取项目列表失败 (${response.status})`);
    }
    
    return response.json();
  },

  // 获取单个项目详情
  getProject: async (projectId) => {
    const response = await fetch(`${API_BASE}/projects/${projectId}`, {
      headers: getHeaders(),
      cache: 'no-store',
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Get project failed:', response.status, errorText);
      const error = new Error(`获取项目失败 (${response.status})`);
      error.status = response.status;
      error.detail = errorText;
      throw error;
    }
    
    return response.json();
  },

  // 删除项目
  deleteProject: async (projectId) => {
    const response = await fetch(`${API_BASE}/projects/${projectId}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Delete project failed:', response.status, errorText);
      throw new Error(`删除项目失败 (${response.status})`);
    }
    
    return response.json();
  },
};

