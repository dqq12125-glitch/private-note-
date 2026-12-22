// 大地图试跑的开关文件：包里有这个文件 = 这是给测试的人试跑大地图的包（TestFlight 试验包）；平常的包、上架的包里没有它，游戏里就什么都不多。
// index.html / openworld.html 只在测试版（启动对象里有 beta）或者网址带 ?trial=1 时才来要它，要不到就算了。
// 有它才再加载 openworld-trial.js（入口、带路、记录、结果页都在那边）。打包名单见那个文件开头。
window.ECHO_TRIAL = { v: 1, minutes: 20 };
document.body.appendChild(Object.assign(document.createElement('script'), { src: 'openworld-trial.js' }));
