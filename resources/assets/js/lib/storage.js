/**
 * 本地存储封装。Safari 隐私模式、存储被禁用等场景下访问 localStorage 会抛出异常，
 * 这里统一吞掉并返回安全默认值，绝不因为存储不可用而让页面脚本中断。
 *
 * area 需要实现 Web Storage 的 getItem/setItem/removeItem 接口；传 null 表示存储不可用。
 */
export function createStorage(area) {
  return {
    get(key) {
      try {
        return area?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        area?.setItem(key, String(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        area?.removeItem(key);
      } catch {
        /* 忽略 */
      }
    },
  };
}
