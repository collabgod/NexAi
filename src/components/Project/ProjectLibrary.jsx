import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2, Clock, FileImage, AlertCircle } from 'lucide-react';
import useStore from '../../store/useStore';

const ProjectLibrary = ({ onClose }) => {
  const { switchProject, deleteProject, showToast } = useStore();
  const [projects, setProjects] = useState([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openingProjectId, setOpeningProjectId] = useState(null);
  const [deletingProjectId, setDeletingProjectId] = useState(null);

  // 加载项目列表
  useEffect(() => {
    loadProjectList();
  }, []);

  const loadProjectList = async () => {
    setLoading(true);
    try {
      const { projectAPI } = await import('../../utils/api.js');
      const result = await projectAPI.getProjects();
      if (result.status === 'success') {
        const list = result.projects || [];
        list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        setProjects(list);
      } else {
        setProjects([]);
      }
    } catch (e) {
      console.error('Failed to load projects:', e);
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenProject = async (project) => {
    console.log('📂 Opening project:', project.id);
    setOpeningProjectId(project.id);
    try {
      const ok = await switchProject(project.id);
      if (ok) {
        onClose();
      } else {
        showToast('打开项目失败，请重试', 'error');
      }
    } finally {
      setOpeningProjectId(null);
    }
  };

  const handleDeleteProject = (projectId, e) => {
    e.stopPropagation();
    setShowDeleteConfirm(projectId);
  };

  const confirmDelete = async () => {
    if (showDeleteConfirm) {
      setDeletingProjectId(showDeleteConfirm);
      const ok = await deleteProject(showDeleteConfirm);
      if (ok) {
        await loadProjectList();
      }
      setDeletingProjectId(null);
      setShowDeleteConfirm(null);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '未知时间';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '未知时间';
    const now = new Date();
    const diff = now - date;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);

    if (hours < 1) return '刚刚';
    if (hours < 24) return `${hours} 小时前`;
    if (days < 7) return `${days} 天前`;
    return date.toLocaleDateString('zh-CN');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="bg-[var(--panel-bg)] rounded-2xl shadow-2xl w-full max-w-5xl max-h-[85vh] overflow-hidden border border-[var(--border-color)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)]">
          <div>
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">项目库</h2>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              {projects.length} 个项目
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* 项目列表 */}
        <div className="overflow-y-auto p-6" style={{ maxHeight: 'calc(85vh - 80px)' }}>
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-[var(--text-secondary)]">
              <p className="text-lg">项目加载中...</p>
            </div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-[var(--text-secondary)]">
              <FileImage size={64} strokeWidth={1} className="mb-4 opacity-20" />
              <p className="text-lg">暂无项目</p>
              <p className="text-sm mt-2 opacity-60">开始创作后会自动保存</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((project) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group relative bg-[var(--bg-secondary)] rounded-xl overflow-hidden border border-[var(--border-color)] hover:border-[var(--text-primary)]/30 transition-all cursor-pointer hover:shadow-lg"
                  onClick={() => handleOpenProject(project)}
                >
                  {/* 缩略图 */}
                  <div className="aspect-video bg-[var(--bg-primary)] relative overflow-hidden">
                    {project.thumbnail ? (
                      <img
                        src={project.thumbnail}
                        alt={project.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <FileImage size={48} className="text-[var(--text-secondary)] opacity-20" />
                      </div>
                    )}
                    
                    {/* 删除按钮 */}
                    <button
                      onClick={(e) => handleDeleteProject(project.id, e)}
                      disabled={openingProjectId === project.id || deletingProjectId === project.id}
                      className="absolute top-2 right-2 p-2 rounded-lg bg-black/50 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500/80 text-white"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {/* 项目信息 */}
                  <div className="p-4">
                    <h3 className="font-medium text-[var(--text-primary)] truncate mb-1">
                      {project.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <Clock size={12} />
                      <span>
                        {openingProjectId === project.id
                          ? '正在打开...'
                          : deletingProjectId === project.id
                            ? '正在删除...'
                            : formatDate(project.updatedAt)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      {/* 删除确认弹窗 */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center"
            onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(null); }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[var(--panel-bg)] rounded-xl p-6 max-w-sm mx-4 border border-[var(--border-color)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="p-2 rounded-lg bg-red-500/10">
                  <AlertCircle size={24} className="text-red-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--text-primary)] mb-1">
                    删除项目
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)]">
                    确定要删除这个项目吗？此操作无法撤销。
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(null); }}
                  className="flex-1 px-4 py-2 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); confirmDelete(); }}
                  disabled={!!deletingProjectId}
                  className="flex-1 px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
                >
                  删除
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default ProjectLibrary;
