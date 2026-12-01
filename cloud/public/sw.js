const NULL_BODY_STATUSES = new Set([101, 103, 204, 205, 304]);

self.Response = class extends Response {
  constructor(body, init) {
    super(NULL_BODY_STATUSES.has(init?.status) ? null : body, init);
  }
};

importScripts('/assets/sw.js');
