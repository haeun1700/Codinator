export async function startScreenShare(pc: RTCPeerConnection) {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
  });

  stream.getTracks().forEach((track) => {
    pc.addTrack(track, stream);
  });

  return stream;
}
