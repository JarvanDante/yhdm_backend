import { requestClient } from "#/api/request";

/**
 * 站点支付信息
 */
export interface SitePaymentInfo {
  id: number;
  site_id: number;
  payment_id: number;
  name: string;
  code: string;
  gateway: number;
  api_url: string;
  merchant_no: string;
  md5_key: string;
  each_min: number;
  each_max: number;
  sort: number;
  money_list: string;
  is_input: number;
  logo: string;
  status: number;
  created_at: string;
  updated_at: string;
}

/**
 * 站点提现信息
 */
export interface SiteWithdrawInfo {
  id: number;
  site_id: number;
  withdraw_id: number;
  name: string;
  code: string;
  gateway: number;
  api_url: string;
  merchant_no: string;
  md5_key: string;
  each_min: number;
  each_max: number;
  sort: number;
  money_list: string;
  is_input: number;
  logo: string;
  status: number;
  created_at: string;
  updated_at: string;
}

/**
 * 获取站点支付列表请求参数
 */
export interface GetSitePaymentsParams {
  payment_id?: number;
  status?: number;
  page: number;
  size: number;
}

/**
 * 获取站点支付列表响应
 */
export interface GetSitePaymentsResponse {
  list: SitePaymentInfo[];
  count: number;
}

/**
 * 更新站点支付请求参数
 */
export interface UpdateSitePaymentParams {
  id: number;
  status?: number;
  sort?: number;
  each_min?: number;
  each_max?: number;
  money_list?: string;
  is_input?: number;
  remark?: string;
  logo?: string;
}

/**
 * 更新站点支付响应
 */
export interface UpdateSitePaymentResponse {
  success: boolean;
  message: string;
}

/**
 * 获取站点提现列表请求参数
 */
export interface GetSiteWithdrawsParams {
  withdraw_id?: number;
  status?: number;
  page: number;
  size: number;
}

/**
 * 获取站点提现列表响应
 */
export interface GetSiteWithdrawsResponse {
  list: SiteWithdrawInfo[];
  count: number;
}

/**
 * 更新站点提现请求参数
 */
export interface UpdateSiteWithdrawParams {
  id: number;
  status?: number;
  sort?: number;
  each_min?: number;
  each_max?: number;
  money_list?: string;
  is_input?: number;
  remark?: string;
  logo?: string;
}

/**
 * 更新站点提现响应
 */
export interface UpdateSiteWithdrawResponse {
  success: boolean;
  message: string;
}

/**
 * 获取站点支付列表
 */
export async function getSitePayments(params: GetSitePaymentsParams) {
  return requestClient.get<GetSitePaymentsResponse>("/balance/site-payments", {
    params,
  });
}

/**
 * 更新站点支付
 */
export async function updateSitePayment(data: UpdateSitePaymentParams) {
  return requestClient.post<UpdateSitePaymentResponse>(
    "/balance/update-site-payment",
    data,
  );
}

/**
 * 获取站点提现列表
 */
export async function getSiteWithdraws(params: GetSiteWithdrawsParams) {
  return requestClient.get<GetSiteWithdrawsResponse>(
    "/balance/site-withdraws",
    {
      params,
    },
  );
}

/**
 * 更新站点提现
 */
export async function updateSiteWithdraw(data: UpdateSiteWithdrawParams) {
  return requestClient.post<UpdateSiteWithdrawResponse>(
    "/balance/update-site-withdraw",
    data,
  );
}

/**
 * 上传图片
 */
export async function uploadImageApi(file: File): Promise<{ image: string }> {
  const formData = new FormData();
  formData.append("image", file);

  return requestClient.post("/app/upload-image", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
}
