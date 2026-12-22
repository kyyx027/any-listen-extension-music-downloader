import { console, request } from '../shared/hostAPI'

export const exposeObject: Partial<IPCExtensionObject> = {
  async request(options) {
    const resp = await request(options.url, {
      method: options.method,
      json: options.json,
      binary: options.binary,
      maxRedirect: options.maxRedirect,
      needRaw: options.needRaw,
      query: options.query,
      form: options.form,
      headers: options.headers,
      timeout: options.timeout,
      formdata: options.formdata,
      text: options.text,
      xml: options.xml,
    })
    return {
      statusCode: resp.statusCode,
      headers: resp.headers,
      body: resp.body,
      raw: resp.raw,
    }
  },
  async log(...args) {
    console.log(...args)
  },
  async error(...args) {
    console.error(...args)
  },
  async warn(...args) {
    console.warn(...args)
  },
  async debug(...args) {
    console.debug(...args)
  },
}