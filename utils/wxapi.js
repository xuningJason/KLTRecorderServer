const axios = require('axios')

const WX_API = {
    // 获取 openid 和 session_key
    code2Session: (code, appid, secret) =>
        axios.get('https://api.weixin.qq.com/sns/jscode2session', {
            params: {
                appid,
                secret,
                js_code: code,
                grant_type: 'authorization_code'
            }
        }),
    
    // 解密手机号
    decryptPhoneNumber: (sessionKey, encryptedData, iv) => {
        const CryptoJS = require('crypto-js')
        const key = CryptoJS.enc.Base64.parse(sessionKey)
        const ivData = CryptoJS.enc.Base64.parse(iv)
        const decrypted = CryptoJS.AES.decrypt(
            encryptedData,
            key,
            { iv: ivData, mode: CryptoJS.mode.CBC }
        )
        return JSON.parse(decrypted.toString(CryptoJS.enc.Utf8))
    }
}

module.exports = WX_API