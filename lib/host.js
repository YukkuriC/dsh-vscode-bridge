import { forwardVscodeLink } from './open-link.js'
import { readAttachImage, takePendingIfChanged } from './attach-store.js'

/** Cordis function-plugin name. */
export const name = 'vscode-bridge'

/** Exact Fetch routes are registered on the shared `/api` channel. */
export const inject = ['connection']

const OPEN_PATH = '/api/vscode-bridge/open'
const ATTACH_PENDING_PATH = '/api/vscode-bridge/attach/pending'
const ATTACH_IMAGE_PATH = '/api/vscode-bridge/attach/image'

/** JSON response for the attach queue. */
function sendJson(payload) {
    return new Response(JSON.stringify(payload), {
        headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
        },
    })
}

/** The vscode:// link carried by one request, or undefined. */
function linkOf(request) {
    const url = new URL(request.url).searchParams.get('url')?.trim()
    return url !== undefined && url.toLowerCase().startsWith('vscode://') ? url : undefined
}

export function apply(ctx) {
    ctx.connection.fetch.register({
        path: OPEN_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async request => {
            const url = linkOf(request)
            if (url === undefined) return new Response('expected ?url=vscode://...', { status: 400 })
            try {
                await forwardVscodeLink(url)
            } catch {
                return new Response('could not hand the link to the OS', { status: 502 })
            }
            return new Response('ok')
        },
    })

    ctx.connection.fetch.register({
        path: ATTACH_PENDING_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: () => sendJson({ items: takePendingIfChanged() ?? [] }),
    })

    ctx.connection.fetch.register({
        path: ATTACH_IMAGE_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: request => {
            const id = new URL(request.url).searchParams.get('id')
            const { bytes, mediaType } = readAttachImage(Number(id))
            return new Response(bytes, {
                headers: {
                    'content-type': mediaType,
                    'cache-control': 'no-store',
                },
            })
        },
    })
}
