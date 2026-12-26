/* Level files (levels/*.js) call FeedSqueek.level({...}), the format of the original game. This collects them for game.js. */
(() => {
  const levels = [];
  Object.assign(window, { FeedSqueek: Object.freeze({ levels, level(d) { levels.push(d); } }) });
})();
