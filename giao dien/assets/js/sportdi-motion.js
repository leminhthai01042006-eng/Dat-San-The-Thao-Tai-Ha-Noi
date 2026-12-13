const sportdiMotion = (() => {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();

  function restore(element, animation) {
    if (active.get(element) !== animation) return;
    active.delete(element);
    for (const [property, value, priority] of animation.styles) {
      if (value) element.style.setProperty(property, value, priority);
      else element.style.removeProperty(property);
    }
  }

  function cancel(element) {
    const animation = active.get(element);
    if (!animation) return;
    animation.controls.cancel();
    restore(element, animation);
  }

  function enter(element, {distance = 8, duration = .2, delay = 0} = {}) {
    cancel(element);
    if (preference.matches || !element?.isConnected || !element.animate || !window.MotionMini?.animate) return;

    const styles = ['opacity', 'transform'].map(property => [
      property, element.style.getPropertyValue(property), element.style.getPropertyPriority(property),
    ]);
    const controls = window.MotionMini.animate(element, {
      opacity:[0, 1],
      transform:[`translateY(${distance}px)`, 'none'],
    }, {duration, delay, ease:[.2, .7, .2, 1]});
    const animation = {controls, styles};
    active.set(element, animation);
    const finish = () => restore(element, animation);
    Promise.resolve(controls).then(finish, finish);
  }

  preference.addEventListener('change', () => {
    if (preference.matches) active.forEach((_, element) => cancel(element));
  });
  return {enter, cancel};
})();
