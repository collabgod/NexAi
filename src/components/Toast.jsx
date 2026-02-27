import { motion, AnimatePresence } from 'framer-motion';
import { Check, X, AlertTriangle, Info } from 'lucide-react';

/**
 * Toast通知组件
 * 统一使用上传参考图成功的样式
 */
const Toast = ({ show, message, type = 'info', onClose }) => {
  // 根据类型获取背景色和图标
  const getTypeStyles = () => {
    switch (type) {
      case 'success':
        return {
          bgColor: 'bg-emerald-500',
          icon: <Check size={14} strokeWidth={3} />,
          iconBgColor: 'text-emerald-500'
        };
      case 'error':
        return {
          bgColor: 'bg-red-500',
          icon: <X size={14} strokeWidth={3} />,
          iconBgColor: 'text-red-500'
        };
      case 'warning':
        return {
          bgColor: 'bg-yellow-500',
          icon: <AlertTriangle size={14} strokeWidth={3} />,
          iconBgColor: 'text-yellow-500'
        };
      default: // info
        return {
          bgColor: 'bg-blue-500',
          icon: <Info size={14} strokeWidth={3} />,
          iconBgColor: 'text-blue-500'
        };
    }
  };

  const { bgColor, icon, iconBgColor } = getTypeStyles();

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -30, scale: 0.9 }}
          transition={{ type: "spring", damping: 20, stiffness: 300 }}
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-[200] px-5 py-3 rounded-lg ${bgColor} text-white text-sm font-medium shadow-sm flex items-center gap-2.5 whitespace-nowrap max-w-md cursor-pointer`}
          onClick={onClose}
        >
          <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center flex-shrink-0">
            <span className={iconBgColor}>{icon}</span>
          </div>
          <span className="max-w-[300px] truncate">{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Toast;
