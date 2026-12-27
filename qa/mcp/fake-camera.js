// Loaded into every page the test browser opens (Playwright MCP --init-script).
// Replaces the real camera with a moving test picture so photo and 10-second video
// capture work in a headless browser or on a CI machine with no camera.
(() => {
  if (!navigator.mediaDevices) return;
  const real = navigator.mediaDevices.getUserMedia?.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c = {}) => {
    if (window.__QA_DENY_CAMERA) throw new DOMException('Permission denied', 'NotAllowedError');
    if (!c.video) return real ? real(c) : Promise.reject(new DOMException('No device', 'NotFoundError'));
    const cv = document.createElement('canvas');
    cv.width = 1280; cv.height = 720;
    const g = cv.getContext('2d');
    let t = 0;
    const draw = () => {
      t++;
      g.fillStyle = '#1d3b2a'; g.fillRect(0, 0, 1280, 720);
      g.fillStyle = '#e9c46a'; g.fillRect((t * 6) % 1280, 300, 160, 120);
      g.fillStyle = '#fff'; g.font = 'bold 56px sans-serif';
      g.fillText('QA TEST CAMERA', 60, 110);
      g.font = '32px monospace'; g.fillText(new Date().toISOString(), 60, 660);
      requestAnimationFrame(draw);
    };
    draw();
    const stream = cv.captureStream(24);
    try {
      if (c.audio) {
        const ac = new AudioContext();
        const osc = ac.createOscillator();
        const dst = ac.createMediaStreamDestination();
        osc.connect(dst); osc.start();
        dst.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
      }
    } catch { /* audio is optional */ }
    return stream;
  };
  navigator.mediaDevices.enumerateDevices = async () => [
    { kind: 'videoinput', deviceId: 'qa-cam', label: 'QA test camera', groupId: 'qa' },
  ];
})();
