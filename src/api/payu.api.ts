/**
 * PayU Payment Gateway & BBPS Plan API Service
 *
 * Handles:
 * - PayU payment initiation and status checking for SIM recharges
 * - BBPS recharge plan fetching (operator detection, plan browsing)
 */

import { api } from '../context/AuthContext'

// ============ PayU Payment Types ============

export interface PayUFormData {
  payuUrl: string
  key: string
  txnid: string
  amount: string
  productinfo: string
  firstname: string
  email: string
  phone: string
  surl: string
  furl: string
  curl: string
  hash: string
  udf1: string
  udf2: string
  udf3: string
  udf4: string
  udf5: string
  rechargeId: string
  paymentId: string
}

export interface InitiatePaymentRequest {
  simId: string
  amount: number
  validity?: number
  plan?: {
    name?: string
    validity?: number
    data?: string
    calls?: string
    sms?: string
  }
  planId?: string  // RechargePlan ID from /api/recharge-plans
  notes?: string
}

export interface PaymentStatusResponse {
  txnId: string
  status: 'created' | 'pending' | 'completed' | 'failed' | 'refunded' | 'cancelled'
  amount: number
  rechargeId: string
  paidAt?: string
  failedAt?: string
  cancelledAt?: string
}

// ============ BBPS Plan Types ============

export interface RechargePlan {
  planName: string
  amount: number
  validity: number
  validityDescription: string
  talkTime: string
  data: string
  calls: string
  sms: string
  description: string
  planType: string
  operatorName?: string
  operatorId?: string
  circleName?: string
  circleId?: string
  _id?: string  // local plan ID
}

export interface OperatorInfo {
  operatorName: string
  operatorId?: string
  circleName?: string
  circleId?: string
}

export interface PlansBySimResponse {
  source: 'bbps' | 'local' | 'none'
  operatorInfo: OperatorInfo
  plans: RechargePlan[]
}

export interface PlansByNumberResponse {
  operatorInfo: OperatorInfo
  plans: RechargePlan[]
}

export interface OperatorListItem {
  operatorCode: string
  operatorName: string
  fixedBill: boolean
}

export interface CircleListItem {
  circleId: string
  circleName: string
}

// ============ PayU Payment API ============

export const payuApi = {
  /**
   * Initiate a recharge payment via PayU
   * Creates a pending recharge + payment record and returns PayU form data
   */
  initiateRechargePayment: async (
    data: InitiatePaymentRequest
  ): Promise<{ success: boolean; message: string; data: PayUFormData }> => {
    const response = await api.post('/payu/initiate-payment', data)
    return response.data
  },

  /**
   * Check payment status by transaction ID
   */
  getPaymentStatus: async (
    txnid: string
  ): Promise<{ success: boolean; data: PaymentStatusResponse }> => {
    const response = await api.get(`/payu/status/${txnid}`)
    return response.data
  },

  /**
   * Check payment status by recharge ID
   */
  getPaymentStatusByRecharge: async (
    rechargeId: string
  ): Promise<{ success: boolean; data: PaymentStatusResponse & { paymentId: string } }> => {
    const response = await api.get(`/payu/status/by-recharge/${rechargeId}`)
    return response.data
  },
}

// ============ BBPS Plan API ============

export const bbpsApi = {
  /**
   * Detect operator and circle from a mobile number
   */
  getOperatorAndCircle: async (
    mobileNumber: string
  ): Promise<{ success: boolean; data: OperatorInfo | null; error?: string }> => {
    const response = await api.get('/payu/plans/operator-circle', {
      params: { mobileNumber },
    })
    return response.data
  },

  /**
   * Get list of all available operators
   */
  getOperators: async (): Promise<{ success: boolean; data: OperatorListItem[]; error?: string }> => {
    const response = await api.get('/payu/plans/operators')
    return response.data
  },

  /**
   * Get list of all available circles
   */
  getCircles: async (): Promise<{ success: boolean; data: CircleListItem[]; error?: string }> => {
    const response = await api.get('/payu/plans/circles')
    return response.data
  },

  /**
   * Fetch recharge plans by operator and circle
   */
  getPlans: async (
    operatorId: string,
    circleId?: string
  ): Promise<{ success: boolean; data: { plans: RechargePlan[]; operatorName?: string; operatorId?: string } | null; error?: string }> => {
    const response = await api.get('/payu/plans', {
      params: { operatorId, circleId },
    })
    return response.data
  },

  /**
   * Auto-detect operator and fetch plans for a mobile number
   */
  getPlansByNumber: async (
    mobile: string
  ): Promise<{ success: boolean; data: PlansByNumberResponse | null; error?: string }> => {
    const response = await api.get(`/payu/plans/by-number/${mobile}`)
    return response.data
  },

  /**
   * Fetch plans for an existing SIM (auto-detects operator from SIM data)
   * Tries BBPS first, falls back to local plan cache
   */
  getPlansBySim: async (
    simId: string
  ): Promise<{ success: boolean; data: PlansBySimResponse | null; error?: string }> => {
    const response = await api.get(`/payu/plans/by-sim/${simId}`)
    return response.data
  },

  /**
   * Fetch custom/personalized plans for a mobile number
   */
  getCustomPlans: async (
    mobileNumber: string,
    operatorId: string,
    circleId?: string
  ): Promise<{ success: boolean; data: { plans: RechargePlan[]; operatorName?: string; operatorId?: string } | null; error?: string }> => {
    const response = await api.get('/payu/plans/custom', {
      params: { mobileNumber, operatorId, circleId },
    })
    return response.data
  },
}

export default payuApi