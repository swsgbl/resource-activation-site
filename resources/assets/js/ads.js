/**
 * 广告位收起逻辑。
 * 广告网络不可达时，AdSense 脚本会留下一个有尺寸的空白框。这里在一段时间后仍未填充就收起整个广告位；
 * 之后如果广告填充成功，再重新展开。
 */
const IDLE_AFTER_MS = 6000;

export function initAds() {
  for (const ad of document.querySelectorAll('.ad')) {
    const ins = ad.querySelector('ins.adsbygoogle');
    if (!ins) {
      ad.hidden = true;
      continue;
    }
    const sync = () => ad.classList.toggle('is-idle', ins.dataset.adStatus !== 'filled');
    new MutationObserver(sync).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    setTimeout(sync, IDLE_AFTER_MS);
  }
}
