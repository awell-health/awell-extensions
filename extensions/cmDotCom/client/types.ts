export interface MessageRequest {
  from: string
  to: string
  message: string
  reference?: string
}

interface BaseResponse<T> {
  data: T
}

/**
 * The JSON body cm.com's gateway returns, both on success and on failure.
 * On success `errorCode` is 0 and every message has status "Accepted".
 */
export interface MessageResponseBody {
  details: string
  errorCode: number
  messages: Array<{
    to: string
    status: string
    reference: string
    parts: number
    messageDetails: string
    messageErrorCode: number
  }>
}

export interface MessageResponse extends BaseResponse<MessageResponseBody> {}
