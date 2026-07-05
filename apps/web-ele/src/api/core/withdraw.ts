import { requestClient } from "#/api/request";

export namespace WithdrawApi {
  // 提现记录项
  export interface WithdrawItem {
    id: number;
    user_id: number;
    username: string;
    trade_no: string;
    grade_name: string;
    bank_card: string;
    money: number;
    status: number;
    status_name: string;
    domain: string;
    remark: string;
    created_at: string;
    updated_at: string;
  }

  // 提现记录列表请求参数
  export interface WithdrawParams {
    username?: string;
    user_id?: number;
    status?: number;
    trade_no?: string;
    domain?: string;
    start_time?: string;
    end_time?: string;
    page: number;
    size: number;
  }

  // 提现记录列表响应
  export interface WithdrawResponse {
    list: WithdrawItem[];
    count: number;
  }

  // 提现审核详情
  export interface WithdrawReviewDetail {
    // ========== 第一块：提现核心信息 ==========
    user_id: number; // 用户ID
    username: string; // 用户名
    withdraw_amount: number; // 本次提现金额
    bank_card_masked: string; // 银行卡（脱敏）
    apply_time: string; // 申请时间
    current_balance: number; // 当前余额
    frozen_balance: number; // 冻结余额

    // ========== 第二块：资金合规与流水 ==========
    total_recharge: number; // 总充值
    valid_bet: number; // 有效投注
    required_flow: number; // 所需流水
    remaining_flow: number; // 还需流水
    today_recharge: number; // 今日充值
    today_withdraw: number; // 今日提现

    // ========== 第三块：风险信息 ==========
    register_time: string; // 注册时间
    register_ip: string; // 注册IP
    vip_level: number; // VIP等级
    total_withdraw_count: number; // 总提现次数
    total_win_lose: number; // 总输赢
    total_bet_multiple: number; // 总打码倍数

    // ========== 其他信息（用于后续处理） ==========
    withdraw_id: number; // 提现记录ID
    trade_no: string; // 流水号
    bank_name: string; // 银行名称
    card_account: string; // 银行户名
    card_no: string; // 完整卡号（仅后台使用）
    deposit_bank: string; // 开户行
    status: number; // 状态
    fee: number; // 手续费
    remark: string; // 备注
  }

  // 提现审核响应 - 直接返回详情对象
  export type WithdrawReviewResponse = WithdrawReviewDetail;

  // 提现审核操作参数
  export interface WithdrawReviewActionParams {
    id: number;
    type: number; // 1: 通过, 0: 拒绝
    fee?: number;
    remark: string;
  }

  // 提现审核操作响应
  export interface WithdrawReviewActionResponse {
    success: boolean;
    message: string;
  }
}

/**
 * 获取提现记录列表
 */
export async function getWithdrawsApi(
  params: WithdrawApi.WithdrawParams,
): Promise<WithdrawApi.WithdrawResponse> {
  return requestClient.get("/balance/withdraws", { params });
}

/**
 * 获取提现审核详情
 */
export async function getWithdrawReviewApi(
  id: number,
): Promise<WithdrawApi.WithdrawReviewDetail> {
  const response = await requestClient.get<{
    data: WithdrawApi.WithdrawReviewDetail;
  }>("/balance/withdraw-review", { params: { id } });
  return response.data;
}

/**
 * 提现审核操作
 */
export async function dealWithWithdrawApi(
  params: WithdrawApi.WithdrawReviewActionParams,
): Promise<WithdrawApi.WithdrawReviewActionResponse> {
  return requestClient.post("/balance/deal-with-withdraw", params);
}
