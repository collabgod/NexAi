import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useStore from '../../store/useStore';
import { adminAPI } from '../../utils/api';
import { X, Plus, Edit, RefreshCw, ArrowLeft, Trash2 } from 'lucide-react';

/**
 * 管理员面板
 * 功能：用户管理、积分管理、使用记录查看
 */
const AdminPanel = ({ onClose }) => {
  const user = useStore(state => state.user);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'logs'
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Toast通知状态
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  
  // 显示Toast通知
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };
  
  // 新用户表单
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    local_quota: 1000,
    is_unlimited: false
  });

  // 编辑用户表单
  const [editForm, setEditForm] = useState({
    local_balance: 0,
    is_unlimited: false
  });

  // 加载用户列表
  const loadUsers = async () => {
    setLoading(true);
    try {
      const result = await adminAPI.listUsers();
      if (result.users) {
        setUsers(result.users);
      }
    } catch (error) {
      console.error('加载用户列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 加载使用记录
  const loadLogs = async () => {
    setLoading(true);
    try {
      const result = await adminAPI.listLogs(100);
      if (result.logs) {
        setLogs(result.logs);
      }
    } catch (error) {
      console.error('加载记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 初始加载
  useEffect(() => {
    if (activeTab === 'users') {
      loadUsers();
    } else {
      loadLogs();
    }
  }, [activeTab]);

  // 添加用户
  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      const result = await adminAPI.addUser(
        newUser.username,
        newUser.password,
        newUser.local_quota,
        newUser.is_unlimited
      );
      
      if (result.code === 0 || result.success) {
        setShowAddModal(false);
        setNewUser({ username: '', password: '', local_quota: 1000, is_unlimited: false });
        loadUsers();
        showToast('用户创建成功', 'success');
      } else {
        showToast(result.detail || result.message || '创建失败', 'error');
      }
    } catch (error) {
      showToast(`创建失败：${error.message}`, 'error');
    }
  };

  // 更新用户
  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      const result = await adminAPI.updateUser(
        editingUser.id,
        editForm.local_balance,
        editForm.is_unlimited
      );
      
      if (result.code === 0 || result.success) {
        setShowEditModal(false);
        setEditingUser(null);
        loadUsers();
        showToast('用户更新成功', 'success');
      } else {
        showToast(result.detail || result.message || '更新失败', 'error');
      }
    } catch (error) {
      showToast(`更新失败：${error.message}`, 'error');
    }
  };

  // 打开编辑模态框
  const openEditModal = (user) => {
    setEditingUser(user);
    setEditForm({
      local_balance: user.local_balance,
      is_unlimited: user.is_unlimited
    });
    setShowEditModal(true);
  };

  // 打开删除确认模态框
  const openDeleteModal = (user) => {
    console.log('openDeleteModal called with user:', user);
    setDeletingUser(user);
    setShowDeleteModal(true);
  };

  // 删除用户
  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    
    try {
      console.log('Deleting user:', deletingUser.user_id);
      const result = await adminAPI.deleteUser(deletingUser.id);
      console.log('Delete result:', result);
      
      if (result.success || result.code === 0) {
        showToast('✅ 用户删除成功！', 'success');
        setShowDeleteModal(false);
        setDeletingUser(null);
        await loadUsers();
      } else {
        showToast(`❌ 删除失败：${result.detail || result.message || '未知错误'}`, 'error');
      }
    } catch (error) {
      console.error('Delete error:', error);
      showToast(`❌ 删除失败：${error.message || '网络错误'}`, 'error');
    }
  };

  // 如果不是管理员，拒绝访问
  if (!user || !user.is_admin) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-[var(--panel-bg)] backdrop-blur-xl rounded-2xl border border-[var(--border-color)] p-8 text-center"
        >
          <div className="text-6xl mb-4">🚫</div>
          <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">权限不足</h2>
          <p className="text-[var(--text-secondary)] mb-6">只有管理员可以访问此页面</p>
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition-colors"
          >
            返回
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="w-full max-w-6xl max-h-[90vh] bg-[var(--panel-bg)] backdrop-blur-xl rounded-2xl border border-[var(--border-color)] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* 标题栏 */}
        <div className="p-6 border-b border-[var(--border-color)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">⚙️ 管理面板</h1>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab 切换 */}
        <div className="px-6 pt-4 flex items-center gap-2">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'users'
                ? 'bg-blue-500 text-white shadow-lg'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/10'
            }`}
          >
            👥 用户管理
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'logs'
                ? 'bg-blue-500 text-white shadow-lg'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/10'
            }`}
          >
            📊 使用记录
          </button>
        </div>

        {/* 内容区域 */}
        <div className="flex-1 overflow-auto p-6">
          <AnimatePresence mode="wait">
            {activeTab === 'users' ? (
              <motion.div
                key="users"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="space-y-4"
              >
              {/* 操作按钮 */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">用户列表</h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={loadUsers}
                    disabled={loading}
                    className="p-2 rounded-lg bg-[var(--text-primary)]/10 hover:bg-[var(--text-primary)]/20 text-[var(--text-primary)] transition-colors disabled:opacity-50"
                  >
                    <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                  </button>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="px-4 py-2 rounded-lg bg-green-500 hover:bg-green-600 text-white font-medium transition-colors flex items-center gap-2"
                  >
                    <Plus size={18} />
                    <span>添加用户</span>
                  </button>
                </div>
              </div>

              {/* 用户表格 */}
              <div className="rounded-xl border border-[var(--border-color)] overflow-hidden shadow-lg">
                <table className="w-full">
                  <thead className="bg-gray-200 dark:bg-gray-800">
                    <tr className="text-gray-900 dark:text-white text-sm font-bold">
                      <th className="text-left p-4 text-base">用户名</th>
                      <th className="text-left p-4 text-base">本地积分</th>
                      <th className="text-left p-4 text-base">公司积分</th>
                      <th className="text-center p-4 text-base">角色</th>
                      <th className="text-center p-4 text-base">无限额度</th>
                      <th className="text-center p-4 text-base">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u, index) => (
                      <tr
                        key={u.id}
                        className="border-t border-[var(--border-color)] hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-all duration-200 bg-white dark:bg-gray-900"
                      >
                        <td className="p-4 text-gray-900 dark:text-white font-bold text-base">{u.username}</td>
                        <td className="p-4 text-yellow-400 dark:text-yellow-300 font-bold text-base">{u.local_balance}</td>
                        <td className="p-4 text-blue-400 dark:text-blue-300 font-bold text-base">{u.company_balance}</td>
                        <td className="p-4 text-center">
                          <span className={`px-3 py-1.5 rounded-lg text-sm font-bold text-white ${
                            u.is_admin ? 'bg-red-500/50 border border-red-400/60 shadow-sm' : 'bg-gray-600/50 border border-gray-500/60 shadow-sm'
                          }`}>
                            {u.is_admin ? '👑 管理员' : '👤 普通'}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          {u.is_unlimited ? (
                            <span className="text-green-400 dark:text-green-300 font-bold text-base">✅ 是</span>
                          ) : (
                            <span className="text-gray-700 dark:text-gray-200 font-bold text-base">❌ 否</span>
                          )}
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => openEditModal(u)}
                              className="px-3 py-2 rounded-lg bg-blue-500/50 hover:bg-blue-500/70 text-white text-sm font-bold transition-all duration-200 flex items-center gap-1.5 border border-blue-400/60 shadow-sm hover:shadow-md"
                            >
                              <Edit size={16} />
                              <span>编辑</span>
                            </button>
                            <button
                              onClick={() => openDeleteModal(u)}
                              disabled={u.is_admin}
                              className="px-3 py-2 rounded-lg bg-red-500/50 hover:bg-red-500/70 text-white text-sm font-bold transition-all duration-200 flex items-center gap-1.5 border border-red-400/60 shadow-sm hover:shadow-md disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-red-500/50"
                              title={u.is_admin ? "不能删除管理员" : "删除用户"}
                            >
                              <Trash2 size={16} />
                              <span>删除</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </motion.div>
            ) : (
              <motion.div
                key="logs"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="space-y-4"
              >
              {/* 使用记录表格 */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">使用记录（最近100条）</h2>
                <button
                  onClick={loadLogs}
                  disabled={loading}
                  className="p-2 rounded-lg bg-[var(--text-primary)]/10 hover:bg-[var(--text-primary)]/20 text-[var(--text-primary)] transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                </button>
              </div>

              <div className="rounded-xl border border-[var(--border-color)] overflow-hidden shadow-lg">
                <table className="w-full">
                  <thead className="bg-gray-200 dark:bg-gray-800">
                    <tr className="text-gray-900 dark:text-white text-sm font-bold">
                      <th className="text-left p-4 text-base">时间</th>
                      <th className="text-left p-4 text-base">用户</th>
                      <th className="text-left p-4 text-base">操作</th>
                      <th className="text-left p-4 text-base">模型</th>
                      <th className="text-right p-4 text-base">消耗积分</th>
                      <th className="text-left p-4 text-base">任务ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log, index) => (
                      <tr
                        key={index}
                        className="border-t border-[var(--border-color)] hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-all duration-200 bg-white dark:bg-gray-900"
                      >
                        <td className="p-4 text-gray-700 dark:text-gray-200 text-sm font-semibold">
                          {new Date(log.timestamp).toLocaleString('zh-CN')}
                        </td>
                        <td className="p-4 text-gray-900 dark:text-white font-bold text-base">{log.username}</td>
                        <td className="p-4 text-gray-900 dark:text-white font-semibold text-base">{log.action}</td>
                        <td className="p-4 text-gray-700 dark:text-gray-200 text-sm font-semibold">{log.model_type || '-'}</td>
                        <td className="p-4 text-right text-yellow-500 dark:text-yellow-300 font-bold text-base">
                          {log.local_cost > 0 ? `-${log.local_cost}` : '0'}
                        </td>
                        <td className="p-4 text-[var(--text-primary)] opacity-50 text-xs font-mono">
                          {log.task_id ? log.task_id.slice(0, 12) + '...' : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* 添加用户模态框 */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-[var(--panel-bg)] backdrop-blur-xl rounded-2xl border border-[var(--border-color)] p-6"
            >
              <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">➕ 添加新用户</h2>
              <form onSubmit={handleAddUser} className="space-y-4">
                <div>
                  <label className="block text-[var(--text-primary)] text-sm font-medium mb-2">用户名</label>
                  <input
                    type="text"
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                    required
                    className="w-full px-4 py-2 rounded-lg bg-[var(--text-primary)]/10 border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="输入用户名"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-primary)] text-sm font-medium mb-2">密码</label>
                  <input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    required
                    minLength={6}
                    className="w-full px-4 py-2 rounded-lg bg-[var(--text-primary)]/10 border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="输入密码"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-primary)] text-sm font-medium mb-2">初始积分</label>
                  <input
                    type="number"
                    value={newUser.local_quota}
                    onChange={(e) => setNewUser({ ...newUser, local_quota: parseInt(e.target.value) })}
                    required
                    min={0}
                    className="w-full px-4 py-2 rounded-lg bg-[var(--text-primary)]/10 border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="unlimited"
                    checked={newUser.is_unlimited}
                    onChange={(e) => setNewUser({ ...newUser, is_unlimited: e.target.checked })}
                    className="w-4 h-4 rounded"
                  />
                  <label htmlFor="unlimited" className="text-[var(--text-primary)] text-sm">设为无限额度用户</label>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 px-4 py-2 rounded-lg bg-[var(--text-primary)]/10 hover:bg-[var(--text-primary)]/20 text-[var(--text-primary)] transition-colors"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 rounded-lg bg-green-500 hover:bg-green-600 text-white font-medium transition-colors"
                  >
                    创建
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 删除确认模态框 */}
      <AnimatePresence>
        {showDeleteModal && deletingUser && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-[var(--panel-bg)] backdrop-blur-xl rounded-2xl border border-[var(--border-color)] p-6"
            >
              <div className="text-center">
                <div className="text-7xl mb-4">⚠️</div>
                <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">确认删除用户</h2>
                <p className="text-[var(--text-primary)] text-lg font-semibold mb-2">
                  您确定要删除用户 <span className="font-bold text-red-300 text-xl">{deletingUser.username}</span> 吗？
                </p>
                <p className="text-[var(--text-secondary)] text-base font-medium mb-6">
                  此操作将永久删除该用户及其所有使用记录，且无法恢复！
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteModal(false);
                      setDeletingUser(null);
                    }}
                    className="flex-1 px-5 py-3 rounded-lg bg-[var(--text-primary)]/10 hover:bg-[var(--text-primary)]/20 text-[var(--text-primary)] font-bold text-base transition-colors"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteUser}
                    className="flex-1 px-5 py-3 rounded-lg bg-red-500 hover:bg-red-600 text-white font-bold text-base transition-colors shadow-lg hover:shadow-xl"
                  >
                    确认删除
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 编辑用户模态框 */}
      <AnimatePresence>
        {showEditModal && editingUser && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-[var(--panel-bg)] backdrop-blur-xl rounded-2xl border border-[var(--border-color)] p-6"
            >
              <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">✏️ 编辑用户: {editingUser.username}</h2>
              <form onSubmit={handleUpdateUser} className="space-y-4">
                <div>
                  <label className="block text-[var(--text-primary)] text-sm font-medium mb-2">本地积分</label>
                  <input
                    type="number"
                    value={editForm.local_balance}
                    onChange={(e) => setEditForm({ ...editForm, local_balance: parseInt(e.target.value) })}
                    required
                    min={0}
                    className="w-full px-4 py-2 rounded-lg bg-[var(--text-primary)]/10 border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="edit-unlimited"
                    checked={editForm.is_unlimited}
                    onChange={(e) => setEditForm({ ...editForm, is_unlimited: e.target.checked })}
                    className="w-4 h-4 rounded"
                  />
                  <label htmlFor="edit-unlimited" className="text-[var(--text-primary)] text-sm">无限额度用户</label>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="flex-1 px-4 py-2 rounded-lg bg-[var(--text-primary)]/10 hover:bg-[var(--text-primary)]/20 text-[var(--text-primary)] transition-colors"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white font-medium transition-colors"
                  >
                    保存
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast通知组件 */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-20 left-1/2 transform -translate-x-1/2 z-[200] max-w-md"
          >
            <div className={`px-6 py-4 rounded-xl shadow-2xl backdrop-blur-xl border ${
              toast.type === 'success' 
                ? 'bg-green-500/90 border-green-400 text-white' 
                : 'bg-red-500/90 border-red-400 text-white'
            }`}>
              <div className="flex items-center gap-3">
                <span className="text-2xl">
                  {toast.type === 'success' ? '✅' : '❌'}
                </span>
                <span className="font-semibold text-base">{toast.message}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminPanel;
