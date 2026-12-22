/**
 * 首页：检索启动器的范围切换，以及 Bento 格子里的实时服务状态。
 */
import { mountHealth } from '../widgets/health.js';

/** 选择“资源中心”时把表单提交到资源页的对应锚点 */
const TARGETS = {
  tools: './toolbox.html',
  resources: './resources.html#system',
};

function initSearch(form) {
  if (!form) return;
  const update = () => {
    const picked = form.querySelector('input[name="scope"]:checked')?.value ?? 'tools';
    form.action = TARGETS[picked] ?? TARGETS.tools;
  };
  form.addEventListener('change', update);
  update();
}

export function init() {
  initSearch(document.querySelector('form.hero-search'));

  const live = document.querySelector('[data-health]');
  if (live) mountHealth(live);
}
