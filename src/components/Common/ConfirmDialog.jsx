import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Check } from 'lucide-react';

const ConfirmDialog = ({ show, title, message, onConfirm, onCancel, confirmText = '确定', cancelText = '取消', type = 'warning', onCancelCallback }) => {
  if (!show) return null;

  const handleCancel = () => {
    if (onCancelCallback) {
      onCancelCallback();
    }
    onCancel();
  };

  const iconColors = {
    warning: 'text-amber-500 bg-amber-500/10',
    danger: 'text-red-500 bg-red-500/10',
    info: 'text-blue-500 bg-blue-500/10'
  };

  const buttonColors = {
    warning: 'bg-amber-500 hover:bg-amber-600',
    danger: 'bg-red-500 hover:bg-red-600',
    info: 'bg-blue-500 hover:bg-blue-600'
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="bg-[var(--panel-bg)] rounded-xl p-6 max-w-md w-full border border-[var(--border-color)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4 mb-4">
              <div className={`p-2 rounded-lg ${iconColors[type]}`}>
                <AlertCircle size={24} />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-[var(--text-primary)] text-lg mb-1">
                  {title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  {message}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCancel}
                className="flex-1 px-4 py-2.5 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5 transition-colors font-medium"
              >
                {cancelText}
              </button>
              <button
                onClick={onConfirm}
                className={`flex-1 px-4 py-2.5 rounded-lg ${buttonColors[type]} text-white transition-colors font-medium`}
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ConfirmDialog;
