export const weights = {
  AUTHORITY: 25,
  THREAT: 25,
  ISOLATION: 30,
  MONEY_REQUEST: 30,
  CREDENTIAL: 45,
  REMOTE_ACCESS: 40,
  URGENCY: 10,
  UNSOLICITED: 10,
  INVESTMENT: 30,
  PRIZE: 30,
  FAMILY_EMERGENCY: 35,
  UTILITY: 30,
  PARCEL: 30,
  KYC: 25,
  USER_INITIATED: -25,
  VERIFIED_FAMILY: -15,
} as const
export type Signal = keyof typeof weights
export const thresholds = { medium: 30, high: 60, prepayment: 50000 } as const
export type Level = 'LOW' | 'MEDIUM' | 'HIGH'
export type Pattern =
  | 'DIGITAL_ARREST'
  | 'INVESTMENT'
  | 'OTP_KYC'
  | 'FAMILY_EMERGENCY'
  | 'UTILITY'
  | 'PRIZE'
  | 'PARCEL'
  | 'REMOTE_ACCESS'
  | 'UNKNOWN'
export type Question = 'who' | 'askMoney' | 'secret' | 'parcelFee'
