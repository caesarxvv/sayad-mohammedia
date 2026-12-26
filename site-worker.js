// Serves the built web app from static assets.
// The .well-known folder cannot be uploaded (hidden folder rule), so the
// Digital Asset Links file for the Android app is answered here instead.
const ASSETLINKS = [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'ma.sayad.mohammedia',
      sha256_cert_fingerprints: [
        'B4:21:D9:DE:A3:A4:09:EB:CE:1B:E1:7E:FE:37:EB:71:0A:08:AB:DE:76:6E:42:38:29:54:05:BE:2D:C5:EB:C7',
      ],
    },
  },
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/.well-known/assetlinks.json') {
      return new Response(JSON.stringify(ASSETLINKS, null, 2), {
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=300',
        },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
