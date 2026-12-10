module.exports = function validAmount(value, { signed = false, zero = true } = {}) {
    if (!['number', 'string'].includes(typeof value)) return false
    const pattern = signed ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/
    const number = Number(value)
    return pattern.test(String(value)) && Number.isFinite(number) &&
        Number.isSafeInteger(Math.round(number * 100)) && (zero || number !== 0)
}
