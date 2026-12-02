
import axios from "@/utils/axios";

export interface NotificationNameItem {
  NOTIFICATIONID: number;
  NOTIFICATIONNAME: string;
  [key: string]: any;
}

export interface GetNotificationTemplatePayload {
  notificationid: number;
  cifid?: number | null;
  appcifid?: number | null;
  appid?: number | null;
  idnumber?: string | null;
  language?: number | null;
}

export interface InsertFollowupNotificationPayload {
  notificationid: number;
  vB_NOTIFICATIONTYPE: number;
  notificationtext: string;
  cifid?: number | null;
  appid?: number | null;
  idnumber?: string | null;
  updateby?: string | null;
}

export interface AllNotificationItem {
  NOTIFICATIONID: number;
  NOTIFICATIONNAME?: string;
  NOTIFICATIONNAME1?: string;
  TEMPLATE?: string;
  TEMPLATE1?: string;
  TEMPLATE2?: string;
  TEMPLATE3?: string;
  VB_NOTIFICATIONTYPE?: number;
  NOTIFICATIONTYPE?: string;
  NOTIFICATIONTYPE_VBCODE?: string;
  [key: string]: any;
}

export interface MessageHistoryItem {
  TTMDRECID?: number;
  TMCARECID?: number;
  NOTIFICATIONID?: number;
  VB_NOTIFICATIONTYPE?: number;
  NOTIFICATIONTYPE?: string;
  CONTACTNUMBER?: string;
  CONTACTDATE?: string;
  USERID?: string;
  MESSAGETEXT?: string;
  MESSAGESTATUS?: string | null;
  UPDATEBY?: string;
  UPDATEDATE?: string;
  [key: string]: any;
}

export interface NotificationHistoryItem {
  TRANSACTIONID?: number | string | null;
  CIFID?: number | string | null;
  CONTACTADDRESS?: string | null;
  NOTIFICATIONID?: number | string | null;
  VB_NOTIFICATIONTYPE?: number | string | null;
  MESSAGETITLE?: string | null;
  MESSAGETEXT?: string | null;
  SCHEDULETIME?: string | null;
  SCHEDULESTARTTIME?: string | null;
  DELIVERYSTATUS?: boolean | string | null;
  READSTATUS?: boolean | string | null;
  [key: string]: any;
}

/**
 * 1. Fetch Notification Names by NOTIFICATIONTYPE and LANGUAGE
 * Endpoint: GET /api/Notification/getnotificationnames
 */
export const getNotificationNames = async (params: {
  NOTIFICATIONTYPE?: number | string;
  LANGUAGE?: number | string;
}): Promise<NotificationNameItem[]> => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/Notification/getnotificationnames`,
      { params }
    );
    if (response.data?.data && Array.isArray(response.data.data)) {
      return response.data.data;
    }
    if (Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching notification names:", error);
    return [];
  }
};

/**
 * 2. Fetch Notification Template for a specific selected notification name
 * Endpoint: POST /api/Notification/getnotificationtemplate
 */
export const getNotificationTemplate = async (
  payload: GetNotificationTemplatePayload
): Promise<string | null> => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.post(
      `${hostUrl}/api/Notification/getnotificationtemplate`,
      payload
    );

    const res = response.data;
    if (res?.responsestatus === false || res?.responsecode === "DATA_SELECT_ERROR") {
      console.warn("Backend getnotificationtemplate returned error:", res?.responsedescription);
      return null;
    }

    if (typeof res === "string" && res.trim()) return res;
    if (typeof res?.data === "string" && res.data.trim()) return res.data;
    if (Array.isArray(res?.data) && res.data.length > 0) {
      const first = res.data[0];
      if (first?.Column1 && String(first.Column1).includes("Invalid column")) {
        return null;
      }
      if (typeof first === "string") return first;
      return (
        first?.TEMPLATE ||
        first?.Template ||
        first?.template ||
        first?.MESSAGETEXT ||
        first?.messagetext ||
        null
      );
    }
    if (res?.TEMPLATE) return res.TEMPLATE;
    if (res?.messagetext) return res.messagetext;
    return null;
  } catch (error: any) {
    console.error("Error fetching notification template:", error);
    return null;
  }
};

/**
 * 3. Send / Insert Followup Notification on Send button click
 * Endpoint: POST /api/Notification/insertfollowupnotification
 */
export const insertFollowupNotification = async (
  payload: InsertFollowupNotificationPayload
) => {
  const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
  try {
    const res = await axios.post(
      `${hostUrl}/api/Notification/insertfollowupnotification`,
      payload
    );
    return res.data;
  } catch (error: any) {
    console.warn("insertfollowupnotification failed, trying add-TranMessageDetails backup:", error?.message);
    try {
      const res2 = await axios.post(
        `${hostUrl}/api/TranMessageDetails/add-TranMessageDetails`,
        {
          tmcaRecId: 9,
          notificationId: payload.notificationid,
          vb_NotificationType: payload.vB_NOTIFICATIONTYPE,
          contactNumber: "",
          contactDate: new Date().toISOString(),
          messagetext: payload.notificationtext,
          userId: payload.updateby,
          updateBy: payload.updateby,
          recStatus: true,
        }
      );
      return res2.data;
    } catch (err2: any) {
      console.error("Both notification insert endpoints failed:", err2);
      return { success: false, error: err2?.message || "Failed to send notification" };
    }
  }
};

/**
 * 4. Fetch All Notifications to get template bodies & details as fallback/enrichment
 * Endpoint: GET /api/MstScheduleNotification/get-All-Notification
 */
export const getAllNotifications = async (params?: {
  Language?: number | string;
  NotificationId?: number | string;
  Vb_NotificationType?: number | string;
}): Promise<AllNotificationItem[]> => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/MstScheduleNotification/get-All-Notification`,
      { params }
    );
    if (response.data?.data && Array.isArray(response.data.data)) {
      return response.data.data;
    }
    if (Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching all notifications:", error);
    return [];
  }
};

/**
 * 5. Fetch Message History for a customer CIF
 * Endpoint: GET /api/TranMessageDetails/get-All-MessageDetails
 */
export const getMessageHistory = async (params: {
  CifId?: number | string | null;
  Language?: number | string;
  UserId?: string;
}): Promise<MessageHistoryItem[]> => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/TranMessageDetails/get-All-MessageDetails`,
      { params }
    );
    if (response.data?.data && Array.isArray(response.data.data)) {
      return response.data.data;
    }
    if (Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching message history:", error);
    return [];
  }
};

/** Fetch notification history for the selected customer/application. */
export const getNotificationsHistory = async (params: {
  cifid?: number | string | null;
  transactionid?: number | string | null;
  language?: number | string;
}): Promise<NotificationHistoryItem[]> => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/Notification/getnotificationshistory`,
      { params }
    );
    if (Array.isArray(response.data?.data)) return response.data.data;
    if (Array.isArray(response.data)) return response.data;
    return [];
  } catch (error: any) {
    console.error("Error fetching notifications history:", error);
    return [];
  }
};

/**
 * 6. Customer Details Get
 */
export const followupCustomerDetailsGet = async (params: Record<string, any>) => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/Customer/get-CustomerDetails`,
      { params }
    );
    const raw = response.data?.data !== undefined ? response.data.data : response.data;
    if (Array.isArray(raw)) {
      return raw.map((item: any, index: number) => ({ ...item, id: item.id || index + 1 }));
    }
    if (raw && typeof raw === "object") {
      return [{ ...raw, id: raw.id || 1 }];
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching customer details:", error);
    return [];
  }
};

/**
 * 7. Followup Details Get
 */
export const followupDetailsGet = async (params: Record<string, any>) => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/TranFollowUpDetails/get-FollowUpDetails`,
      { params: params?.params ? params.params : params }
    );
    const raw = response.data?.data !== undefined ? response.data.data : response.data;
    if (Array.isArray(raw)) {
      return raw.map((item: any, index: number) => ({ ...item, id: item.id || index + 1 }));
    }
    if (raw && typeof raw === "object") {
      return [{ ...raw, id: raw.id || 1 }];
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching followup details:", error);
    return [];
  }
};

/**
 * 8. Fetch customer contracts/loan data to get real APPID/LOANID
 * Endpoint: GET /api/Customer/get-CustomerContractsList
 */
export const getCustomerContractsList = async (params: {
  CIFID: number | string;
  language?: number | string;
}) => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/Customer/get-CustomerContractsList`,
      { params }
    );
    if (response.data?.data && Array.isArray(response.data.data)) {
      return response.data.data;
    }
    if (Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching customer contracts:", error);
    return [];
  }
};

/**
 * 9. Fetch detailed financial breakdown for a specific customer contract
 * Endpoint: GET /api/Customer/get-CustomerContractDetails
 */
export const getCustomerContractDetails = async (params: {
  LOANID: number | string;
  CIFID: number | string;
  language?: number | string;
}) => {
  try {
    const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
    const response = await axios.get(
      `${hostUrl}/api/Customer/get-CustomerContractDetails`,
      { params }
    );
    const raw = response.data;
    const nested = raw?.data;
    const detail =
      raw?.ContractDetails?.[0] ||
      raw?.ContractDetail?.[0] ||
      nested?.ContractDetails?.[0] ||
      nested?.ContractDetail?.[0] ||
      (Array.isArray(nested) ? nested[0] : null) ||
      (nested && typeof nested === "object" && !Array.isArray(nested) ? nested : null) ||
      (Array.isArray(raw) ? raw[0] : null);

    return detail && typeof detail === "object" ? detail : null;
  } catch (error: any) {
    console.error("Error fetching customer contract details:", error);
    return null;
  }
};


export interface EscalationUserItem {
  USERID: string;
  USERNAME: string;
  [key: string]: any;
}

export interface AddEscalationPayload {
  financierid?: number;
  cifid?: number;
  appid?: number;
  loanid?: number;
  escalatedfromuserid: string;
  escalatedtouserid: string;
  isescalatedtoeveryone: boolean;
  comments: string;
  maker: string;
  TMCARECID?: number;
  tmcarecid?: number;
  tmcaRecId?: number;
  [key: string]: any;
}

/**
 * 9. Fetch Escalation Users
 * Endpoint: GET /api/Escalation/getusers
 */
export const getEscalationUsers = async (params: {
  USERID: string;
  language?: number | string;
}): Promise<EscalationUserItem[]> => {
  const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
  try {
    const response = await axios.get(`${hostUrl}/api/Escalation/getusers`, {
      params: {
        USERID: params.USERID,
        userId: params.USERID,
        language: params.language ?? 1,
      },
    });
    const resData = response.data;
    if (resData?.data && Array.isArray(resData.data)) {
      return resData.data;
    }
    if (Array.isArray(resData)) {
      return resData;
    }
    return [];
  } catch (error: any) {
    if (error?.response?.status === 405) {
      try {
        const postRes = await axios.post(`${hostUrl}/api/Escalation/getusers`, {
          USERID: params.USERID,
          userId: params.USERID,
          language: params.language ?? 1,
        });
        if (postRes.data?.data && Array.isArray(postRes.data.data)) {
          return postRes.data.data;
        }
        if (Array.isArray(postRes.data)) {
          return postRes.data;
        }
      } catch (err2) {
        console.error("POST getusers fallback failed:", err2);
      }
    }
    console.error("Error fetching escalation users:", error);
    return [];
  }
};

/**
 * 10. Add New Escalation
 * Endpoint: POST /api/Escalation/addnewescalation
 */
export const addNewEscalation = async (
  payload: AddEscalationPayload,
  extraParams?: Record<string, any>
) => {
  const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
  const params: Record<string, any> = { ...extraParams };
  const tmcaVal = payload.TMCARECID ?? payload.tmcarecid ?? payload.tmcaRecId;
  if (tmcaVal !== undefined && tmcaVal !== null && Number(tmcaVal) > 0) {
    params.TMCARECID = Number(tmcaVal);
    params.tmcarecid = Number(tmcaVal);
    params.tmcaRecId = Number(tmcaVal);
  }
  const response = await axios.post(
    `${hostUrl}/api/Escalation/addnewescalation`,
    payload,
    Object.keys(params).length > 0 ? { params } : undefined
  );
  return response.data;
};

export interface AddLoanCommentPayload {
  tmcarecid?: number;
  financierid?: number;
  cifid?: number;
  appid?: number;
  loanid?: number;
  fromuserid: string;
  touserid?: string | null;
  istoeveryone: boolean;
  comments: string;
  maker?: string;
}

export interface GetLoanCommentsPayload {
  financierid?: number;
  userid: string;
  transactionid?: number;
  cifid?: number;
  appid?: number;
  loanid?: number;
  todate?: string;
  fromdate?: string;
  language?: number;
}

export interface LoanCommentItem {
  TLERECID?: number;
  TMCARECID?: number;
  FINANCIERID?: number;
  CIFID?: number;
  APPID?: number;
  LOANID?: number;
  FROMUSERID?: string;
  FROMUSERNAME?: string;
  TOUSERID?: string | null;
  TOUSERNAME?: string;
  ISTOEVERYONE?: boolean;
  COMMENTS?: string;
  ISESCALATION?: boolean;
  MAKER?: string;
  MAKEDATE?: string;
  UPDATEBY?: string | null;
  UPDATEDATE?: string | null;
  RECSTATUS?: boolean;
  [key: string]: any;
}

/**
 * 11. Add New Loan Comment
 * Endpoint: POST /api/Comments/addnewcomments
 */
export const addLoanComment = async (payload: AddLoanCommentPayload) => {
  const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
  const body = {
    tmcarecid: Number(payload.tmcarecid || 0),
    financierid: Number(payload.financierid || 1),
    cifid: Number(payload.cifid || 0),
    appid: Number(payload.appid || 0),
    loanid: Number(payload.loanid || 0),
    fromuserid: String(payload.fromuserid || "sysadmin"),
    touserid: payload.touserid ? String(payload.touserid) : null,
    istoeveryone: Boolean(payload.istoeveryone),
    comments: String(payload.comments || ""),
    maker: String(payload.maker || payload.fromuserid || "sysadmin"),
  };
  const response = await axios.post(`${hostUrl}/api/Comments/addnewcomments`, body);
  return response.data;
};

/**
 * 12. Get Loan Comments
 * Endpoint: POST /api/Comments/getloancomments
 */
export const getLoanComments = async (
  payload: GetLoanCommentsPayload
): Promise<LoanCommentItem[]> => {
  const hostUrl = process.env.HOST_API_KEY || "https://demo.finnovator.com.sa:8015";
  const body = {
    financierid: Number(payload.financierid || 1),
    userid: String(payload.userid || "sysadmin"),
    transactionid: Number(payload.transactionid || 0),
    cifid: Number(payload.cifid || 0),
    appid: Number(payload.appid || 0),
    loanid: Number(payload.loanid || 0),
    todate: payload.todate || new Date().toISOString(),
    fromdate: payload.fromdate || "2020-01-01T00:00:00.000Z",
    language: Number(payload.language ?? 1),
  };
  const response = await axios.post(`${hostUrl}/api/Comments/getloancomments`, body);
  if (response.data?.data && Array.isArray(response.data.data)) {
    return response.data.data;
  }
  if (Array.isArray(response.data)) {
    return response.data;
  }
  return [];
};


