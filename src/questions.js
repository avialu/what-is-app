// A Web Worker: builds the questions of a long chat next to the page, so the screen never freezes. build.mjs puts chat.js in front of it.
// It has no network access: the Worker serves it with a policy that allows nothing.
let chat = null;
onmessage = ({ data }) => {
  if (data.chat) chat = data.chat;
  try {
    const pools = makePools(chat.msgs, chat.files, data.opts);
    postMessage({ id: data.id, pools, pics: pools.pics });
  } catch { postMessage({ id: data.id, failed: true }); }
};
