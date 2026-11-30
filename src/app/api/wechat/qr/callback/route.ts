import {NextRequest} from 'next/server'
import {completeWechatLogin} from '../../login'

export const GET = (req: NextRequest) => completeWechatLogin(req, true)
