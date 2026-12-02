"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import {
  Phone,
  MessageSquare,
  MessageCircle,
  Mail,
  ArrowLeft,
  X,
  ChevronDown,
  Check,
  Loader2,
  AlertTriangle,
  AlertCircle,
  Calendar,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  dashboardParams,
  hasDashabordParams,
  languageParams,
} from "@/lib/redux/slices/dashboardApplSlice";
import { setSelectedUserId } from "@/lib/redux/slices/userTabSlice";
import { useAuth } from "@/hooks/useAuth";
import { formatDateKSA } from "@/utils/helpers";
import { vbValue, Option } from "@/utils/dropDownApis";
import { toast } from "sonner";

import { FollowUpModal } from "./FollowUpModal";
import { EscalateModal } from "./EscalateModal";
import { EscalatedInfoModal } from "./EscalatedInfoModal";
import { AddLoanCommentModal } from "./AddLoanCommentModal";
import {
  getNotificationNames,
  getNotificationTemplate,
  insertFollowupNotification,
  getAllNotifications,
  getNotificationsHistory,
  getCustomerContractsList,
  NotificationNameItem,
  AllNotificationItem,
  NotificationHistoryItem,
  GetNotificationTemplatePayload,
  InsertFollowupNotificationPayload,
} from "../HandlingAPIs";

interface ActionsProps {
  cifId?: number | string | null;
  customerDetails?: Record<string, any>;
  followupDetails?: Record<string, any>;
  loanContracts?: any[];
  skipInitialContractsFetch?: boolean;
  backUrl?: string;
  onBack?: () => void;
  backLabel?: string;
  compact?: boolean;
  onCommentAdded?: () => void;
}

interface TemplateItem {
  id: number;
  title: string;
  content: string;
}

interface FormattedHistoryItem {
  id: string | number;
  title: string;
  date: string;
  time: string;
  status: string;
  message?: string;
  recipient?: string;
}

export const Actions: React.FC<ActionsProps> = ({
  cifId,
  customerDetails,
  followupDetails,
  loanContracts: initialLoanContracts,
  skipInitialContractsFetch = false,
  backUrl,
  onBack,
  backLabel = "Back",
  compact = false,
  onCommentAdded,
}) => {
  const router = useRouter();
  const dispatch = useDispatch();
  const smartView = useSelector(dashboardParams);
  const selectedLanguage = useSelector(languageParams);
  const { user: authUser } = useAuth();

  const language = selectedLanguage === "ar" ? 2 : 1;
  const activeUpdateBy = String(
    authUser?.id || authUser?.Userid || authUser?.username || "1"
  );

  const [loanContracts, setLoanContracts] = useState<any[]>(
    initialLoanContracts || []
  );

  useEffect(() => {
    if (initialLoanContracts && initialLoanContracts.length > 0) {
      setLoanContracts(initialLoanContracts);
    }
  }, [initialLoanContracts]);

  // Helper to resolve verified IDs checking loan data first, then customer/followup details
  const resolveIds = useCallback(
    (contractsList: any[] = loanContracts) => {
      const firstContract =
        Array.isArray(contractsList) && contractsList.length > 0
          ? contractsList[0]
          : null;

      // 1. CIF ID: Check props, smartView, customerDetails, followupDetails, then loan contract
      const rawCif =
        cifId ??
        customerDetails?.CIFID ??
        followupDetails?.CIFID ??
        smartView?.CIFID ??
        firstContract?.CIFID ??
        null;
      const resolvedCifId: number | null =
        rawCif !== null &&
          rawCif !== undefined &&
          !isNaN(Number(rawCif)) &&
          Number(rawCif) > 0
          ? Number(rawCif)
          : null;

      // 2. APP ID: In Followup/Collection there is no Application ID, so it is strictly null unless coming from an application workflow
      const rawAppId =
        customerDetails?.APPLICATIONID ??
        followupDetails?.APPLICATIONID ??
        smartView?.APPLICATIONID ??
        null;
      const resolvedAppId: number | null =
        rawAppId !== null &&
          rawAppId !== undefined &&
          !isNaN(Number(rawAppId)) &&
          Number(rawAppId) > 0
          ? Number(rawAppId)
          : null;

      // 3. APPCIF ID: Check customerDetails, smartView, or loan contract
      const rawAppCifId =
        customerDetails?.APPCIFID ??
        customerDetails?.Appcifid ??
        smartView?.APPCIFID ??
        firstContract?.APPCIFID ??
        null;
      const resolvedAppCifId: number | null =
        rawAppCifId !== null &&
          rawAppCifId !== undefined &&
          !isNaN(Number(rawAppCifId)) &&
          Number(rawAppCifId) > 0
          ? Number(rawAppCifId)
          : null;

      // 4. ID NUMBER: Check customerDetails, followupDetails, smartView, or loan contract
      const rawIdNumber =
        customerDetails?.IDNUMBER ??
        customerDetails?.Idnumber ??
        followupDetails?.IDNUMBER ??
        smartView?.IDNUMBER ??
        firstContract?.IDNUMBER ??
        null;
      const resolvedIdNumber: string | null =
        rawIdNumber &&
          String(rawIdNumber).trim() !== "" &&
          String(rawIdNumber).toLowerCase() !== "string" &&
          String(rawIdNumber) !== "—"
          ? String(rawIdNumber).trim()
          : null;

      return {
        cifId: resolvedCifId,
        appId: resolvedAppId,
        appCifId: resolvedAppCifId,
        idNumber: resolvedIdNumber,
      };
    },
    [cifId, customerDetails, followupDetails, smartView, loanContracts]
  );

  const currentResolved = resolveIds();
  const activeCifId = currentResolved.cifId;
  const activeAppId = currentResolved.appId;
  const activeAppCifId = currentResolved.appCifId;
  const activeIdNumber = currentResolved.idNumber;

  // Proactively fetch loan data contracts if not available yet and activeCifId exists
  useEffect(() => {
    if (skipInitialContractsFetch || !activeCifId || loanContracts.length > 0) return;

    const fetchLoanData = async () => {
      try {
        const contracts = await getCustomerContractsList({
          CIFID: activeCifId,
          language: language,
        });
        if (Array.isArray(contracts) && contracts.length > 0) {
          setLoanContracts(contracts);
        }
      } catch (err) {
        console.error("Error checking loan contracts for APPID:", err);
      }
    };

    fetchLoanData();
  }, [skipInitialContractsFetch, activeCifId, loanContracts.length, language]);

  const handleSmartViewClick = () => {
    const targetCif = activeCifId || 1;
    const payload = {
      ...smartView,
      ...customerDetails,
      ...followupDetails,
      CIFID: targetCif,
      language: language,
    };

    dispatch(hasDashabordParams(payload));
    dispatch(setSelectedUserId(Number(targetCif)));
    localStorage.setItem("searchContractParams", JSON.stringify(payload));

    router.push("/dashboard/SmartView/SearchContracts/ContractDetails");
  };

  const [openCallModal, setOpenCallModal] = useState(false);
  const [openCommunicationModal, setOpenCommunicationModal] = useState(false);
  const [openFollowUpModal, setOpenFollowUpModal] = useState(false);
  const [openEscalateModal, setOpenEscalateModal] = useState(false);
  const [openEscalatedInfoModal, setOpenEscalatedInfoModal] = useState(false);
  const [openAddCommentModal, setOpenAddCommentModal] = useState(false);
  const [escalatedState, setEscalatedState] = useState<{
    isEscalated?: boolean;
    escalatedTo?: string | null;
    escalationDate?: string | null;
    expireDate?: string | null;
    reason?: string | null;
  } | null>(null);
  const [commType, setCommType] = useState<"sms" | "whatsapp" | "email">("sms");

  // Sync escalation state from sessionStorage and parent props
  useEffect(() => {
    let stored: any = null;
    if (typeof window !== "undefined") {
      try {
        const item = sessionStorage.getItem("currentEscalationData");
        if (item) stored = JSON.parse(item);
      } catch (e) {
        // ignore
      }
    }

    const isEsc = Boolean(
      customerDetails?.ISESCALATED ??
      customerDetails?.isEscalated ??
      customerDetails?.IsEscalated ??
      smartView?.ISESCALATED ??
      smartView?.isEscalated ??
      smartView?.IsEscalated ??
      followupDetails?.ISESCALATED ??
      followupDetails?.isEscalated ??
      followupDetails?.IsEscalated ??
      stored?.ISESCALATED
    );

    const toUser =
      customerDetails?.ESCALATEDTO ||
      customerDetails?.escalatedTo ||
      smartView?.ESCALATEDTO ||
      smartView?.escalatedTo ||
      followupDetails?.ESCALATEDTO ||
      stored?.ESCALATEDTO ||
      null;

    const escDate =
      customerDetails?.ESCALATIONDATE ||
      customerDetails?.escalationDate ||
      smartView?.ESCALATIONDATE ||
      smartView?.escalationDate ||
      followupDetails?.ESCALATIONDATE ||
      stored?.ESCALATIONDATE ||
      null;

    const expDate =
      customerDetails?.EXPIREDATE ||
      customerDetails?.expireDate ||
      smartView?.EXPIREDATE ||
      smartView?.expireDate ||
      followupDetails?.EXPIREDATE ||
      stored?.EXPIREDATE ||
      null;

    const reason =
      customerDetails?.LCESCALATIONREASON ||
      customerDetails?.lcescalationreason ||
      smartView?.LCESCALATIONREASON ||
      smartView?.lcescalationreason ||
      stored?.LCESCALATIONREASON ||
      null;

    if (isEsc || toUser || escDate || expDate) {
      setEscalatedState({
        isEscalated: isEsc,
        escalatedTo: toUser,
        escalationDate: escDate,
        expireDate: expDate,
        reason,
      });
    }
  }, [customerDetails, smartView, followupDetails]);

  const isCaseEscalated = Boolean(
    escalatedState?.isEscalated ??
    customerDetails?.ISESCALATED ??
    customerDetails?.isEscalated ??
    smartView?.ISESCALATED ??
    smartView?.isEscalated ??
    followupDetails?.ISESCALATED
  );

  const resolvedEscalatedTo =
    escalatedState?.escalatedTo ||
    customerDetails?.ESCALATEDTO ||
    smartView?.ESCALATEDTO ||
    followupDetails?.ESCALATEDTO ||
    null;

  const resolvedEscalationDate =
    escalatedState?.escalationDate ||
    customerDetails?.ESCALATIONDATE ||
    smartView?.ESCALATIONDATE ||
    followupDetails?.ESCALATIONDATE ||
    null;

  const resolvedExpireDate =
    escalatedState?.expireDate ||
    customerDetails?.EXPIREDATE ||
    smartView?.EXPIREDATE ||
    followupDetails?.EXPIREDATE ||
    null;

  const resolvedEscalationReason =
    escalatedState?.reason ||
    customerDetails?.LCESCALATIONREASON ||
    smartView?.LCESCALATIONREASON ||
    followupDetails?.LCESCALATIONREASON ||
    null;

  // Dynamic template & history states
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [loadingTemplateContent, setLoadingTemplateContent] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [activeTemplates, setActiveTemplates] = useState<TemplateItem[]>([]);
  const [selectedTemplateIndex, setSelectedTemplateIndex] = useState<number | null>(null);
  const [messageContent, setMessageContent] = useState("");
  const [historyList, setHistoryList] = useState<FormattedHistoryItem[]>([]);
  const [notifTypeOptions, setNotifTypeOptions] = useState<Option[]>([]);
  const allNotificationsCache = useRef<AllNotificationItem[]>([]);

  // Customer contact info (strictly from API/store, no static dummy fallbacks)
  const customerFullName =
    customerDetails?.CUSTOMERNAME ||
    customerDetails?.FULLNAME ||
    customerDetails?.CUSTOMERFULLNAME ||
    smartView?.CUSTOMERNAME ||
    smartView?.CUSTOMERFULLNAME ||
    "—";

  const customerContactNumber =
    customerDetails?.MOBILENUMBER ||
    customerDetails?.PRIMARYCONTACT ||
    customerDetails?.CONTACTNUMBER ||
    smartView?.MOBILENUMBER ||
    smartView?.PRIMARYCONTACT ||
    "—";

  const customerEmail =
    customerDetails?.EMAIL ||
    customerDetails?.Email ||
    smartView?.EMAIL ||
    "";

  // Call history (only populated from API when available)
  const callHistory: { id: number; duration: string; date: string; time: string; status: string }[] = [];

  // Helper to interpolate placeholder tags in templates
  const interpolateTemplate = useCallback(
    (rawText: string) => {
      if (!rawText) return "";
      return rawText
        .replace(/\{CUSTOMERFULLNAME\}/gi, customerFullName)
        .replace(/\{CUSTOMERNAME\}/gi, customerFullName)
        .replace(/\{FULLNAME\}/gi, customerFullName)
        .replace(/\{CONTACTNUMBER\}/gi, customerContactNumber)
        .replace(/\{MOBILENUMBER\}/gi, customerContactNumber)
        .replace(/\{EMAIL\}/gi, customerEmail)
        .replace(/\{CIFID\}/gi, String(activeCifId))
        .replace(/\{APPID\}/gi, String(activeAppId));
    },
    [customerFullName, customerContactNumber, customerEmail, activeCifId, activeAppId]
  );

  // Helper to format date & time for history cards
  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return { date: "—", time: "" };
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return { date: formatDateKSA(dateStr) || dateStr, time: "" };
      const date = formatDateKSA(d);
      const time = d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      return { date, time };
    } catch {
      return { date: dateStr, time: "" };
    }
  };

  // Fallback template configurations for each channel
  const fallbackTemplatesConfig: Record<
    "sms" | "whatsapp" | "email",
    { title: string; templates: TemplateItem[] }
  > = {
    sms: {
      title: "Send SMS",
      templates: [
        {
          id: 101,
          title: "Regular Sms",
          content: `Dear Customer,\nYou have overdue balance as per our records, if you have not settled yet, please process it urgently to avoid negative score in your credit history.\n\nFor details, please contact 800 12341234`,
        },
        {
          id: 102,
          title: "Default Sms",
          content: `Dear Customer,\nThis is a notification regarding your default status account. Please process settlement urgently to avoid negative score in your credit history.\n\nFor details, please contact 800 12341234`,
        },
        {
          id: 103,
          title: "Legal Notice",
          content: `Dear Customer,\nThis is a legal notice regarding your overdue account. Immediate settlement is required to avoid further legal procedures.\n\nFor details, please contact 800 12341234`,
        },
      ],
    },
    whatsapp: {
      title: "Send WhatsApp",
      templates: [
        {
          id: 201,
          title: "Regular WhatsApp",
          content: `Dear Customer,\nYou have overdue balance as per our records, if you have not settled yet, please process it urgently to avoid negative score in your credit history.\n\nFor details, please contact 800 12341234`,
        },
        {
          id: 202,
          title: "Default WhatsApp",
          content: `Dear Customer,\nThis is a notification regarding your default status account. Please process settlement urgently to avoid negative score in your credit history.\n\nFor details, please contact 800 12341234`,
        },
        {
          id: 203,
          title: "Legal Notice",
          content: `Dear Customer,\nThis is a legal notice regarding your overdue account. Immediate settlement is required to avoid further legal procedures.\n\nFor details, please contact 800 12341234`,
        },
      ],
    },
    email: {
      title: "Send Email",
      templates: [
        {
          id: 301,
          title: "Regular Email",
          content: `Dear Customer,\nYou have overdue balance as per our records, if you have not settled yet, please process it urgently to avoid negative score in your credit history.\n\nFor details, please contact 800 12341234`,
        },
        {
          id: 302,
          title: "Default Email",
          content: `Dear Customer,\nThis is a notification regarding your default status account. Please process settlement urgently to avoid negative score in your credit history.\n\nFor details, please contact 800 12341234`,
        },
        {
          id: 303,
          title: "Legal Notice",
          content: `Dear Customer,\nThis is a legal notice regarding your overdue account. Immediate settlement is required to avoid further legal procedures.\n\nFor details, please contact 800 12341234`,
        },
      ],
    },
  };

  const fetchedNotifLangRef = useRef<number | null>(null);

  // Load NOTIFICATIONTYPE VB options once per language
  useEffect(() => {
    if (fetchedNotifLangRef.current === Number(language)) return;
    fetchedNotifLangRef.current = Number(language);
    const fetchOptions = async () => {
      try {
        const opts = await vbValue("NOTIFICATIONTYPE", String(language));
        if (Array.isArray(opts) && opts.length > 0) {
          setNotifTypeOptions(opts);
        }
      } catch (err) {
        fetchedNotifLangRef.current = null;
        console.error("Error fetching NOTIFICATIONTYPE vb options:", err);
      }
    };
    fetchOptions();
  }, [language]);

  // Determine current notification type code (e.g. 21543 for SMS)
  const getNotificationTypeCode = useCallback(
    (type: "sms" | "whatsapp" | "email"): number => {
      if (notifTypeOptions.length > 0) {
        const matched = notifTypeOptions.find((opt) =>
          String(opt.label).toLowerCase().includes(type.toLowerCase())
        );
        if (matched && matched.value) {
          return Number(matched.value);
        }
      }
      if (type === "sms") return 21543;
      if (type === "whatsapp") return 21544;
      return 21542; // email
    },
    [notifTypeOptions]
  );

  /**
   * STEP 2: Fetch specific template content by calling POST /api/Notification/getnotificationtemplate
   */
  const fetchTemplateContent = useCallback(
    async (notifId: number, nameFallback?: string) => {
      setLoadingTemplateContent(true);
      try {
        let currentContracts = loanContracts;
        if ((!currentContracts || currentContracts.length === 0) && activeCifId) {
          try {
            const fetched = await getCustomerContractsList({
              CIFID: activeCifId,
              language: language,
            });
            if (Array.isArray(fetched) && fetched.length > 0) {
              currentContracts = fetched;
              setLoanContracts(fetched);
            }
          } catch (e) {
            console.error("Error fetching loan contracts in fetchTemplateContent:", e);
          }
        }

        const resolved = resolveIds(currentContracts);

        const payload: GetNotificationTemplatePayload = {
          notificationid: 3,
          cifid: 40403,
          appcifid: 0,
          appid: 60364,
          idnumber: "string",
          language: 1,
          // notificationid: Number(notifId),
          // cifid: resolved.cifId,       // null if not available
          // appcifid: resolved.appCifId, // null if not available
          // appid: resolved.appId,       // null if not available
          // idnumber: resolved.idNumber, // null if not available
          // language: language,
        };

        // Hit POST /api/Notification/getnotificationtemplate
        const templateResult = await getNotificationTemplate(payload);

        if (templateResult && typeof templateResult === "string" && templateResult.trim()) {
          setMessageContent(interpolateTemplate(templateResult));
          return;
        }

        // Fallback 1: Match from cached get-All-Notification
        const matched = allNotificationsCache.current.find(
          (a) => Number(a.NOTIFICATIONID) === Number(notifId)
        );
        const matchedBody =
          matched?.TEMPLATE ||
          matched?.TEMPLATE1 ||
          matched?.TEMPLATE2 ||
          matched?.TEMPLATE3;

        if (matchedBody) {
          setMessageContent(interpolateTemplate(matchedBody));
          return;
        }

        // Fallback 2: Channel default template
        const defaultTemplates = fallbackTemplatesConfig[commType]?.templates || [];
        const fallbackTmpl =
          defaultTemplates.find((t) => t.id === notifId) || defaultTemplates[0];

        if (fallbackTmpl) {
          setMessageContent(interpolateTemplate(fallbackTmpl.content));
          return;
        }

        setMessageContent(
          interpolateTemplate(
            `Dear Customer,\nThis is a notification regarding ${nameFallback || "your account"}. Please contact 800 12341234 for details.`
          )
        );
      } catch (err) {
        console.error("Error in fetchTemplateContent:", err);
      } finally {
        setLoadingTemplateContent(false);
      }
    },
    [activeCifId, activeAppCifId, activeAppId, activeIdNumber, language, commType, interpolateTemplate]
  );

  /**
   * STEP 1: Fetch notification names by calling GET /api/Notification/getnotificationnames
   */
  const fetchCommunicationData = useCallback(
    async (type: "sms" | "whatsapp" | "email") => {
      setLoadingTemplates(true);
      setLoadingHistory(true);

      const typeCode = getNotificationTypeCode(type);

      try {
        // 1. GET /api/Notification/getnotificationnames
        // 2. GET /api/MstScheduleNotification/get-All-Notification (for cache/fallback)
        // 3. GET /api/Notification/getnotificationshistory (for notification history)
        const [namesRes, allNotifsRes, historyRes] = await Promise.all([
          getNotificationNames({
            NOTIFICATIONTYPE: typeCode,
            LANGUAGE: language,
          }),
          getAllNotifications({
            Language: language,
          }),
          getNotificationsHistory({
            cifid: activeCifId,
            transactionid:
              activeAppId ??
              customerDetails?.APPID ??
              followupDetails?.APPID ??
              smartView?.APPID ??
              null,
            language,
          }),
        ]);

        if (Array.isArray(allNotifsRes)) {
          allNotificationsCache.current = allNotifsRes;
        }

        let templatesList: TemplateItem[] = [];

        if (Array.isArray(namesRes) && namesRes.length > 0) {
          templatesList = namesRes.map((nameItem: NotificationNameItem) => ({
            id: Number(nameItem.NOTIFICATIONID),
            title: nameItem.NOTIFICATIONNAME || `Template ${nameItem.NOTIFICATIONID}`,
            content: "",
          }));
        } else {
          // Fallback if no names returned from DB for this channel yet
          templatesList = fallbackTemplatesConfig[type]?.templates || [];
        }

        setActiveTemplates(templatesList);
        setSelectedTemplateIndex(null);
        setMessageContent("");



        // Process dynamic history
        if (Array.isArray(historyRes) && historyRes.length > 0) {
          const requestedTypeCode = getNotificationTypeCode(type);
          const channelHistory = historyRes.filter((item: NotificationHistoryItem) =>
            item.VB_NOTIFICATIONTYPE == null ||
            Number(item.VB_NOTIFICATIONTYPE) === requestedTypeCode
          );
          const formattedHistory: FormattedHistoryItem[] = channelHistory.map(
            (item: NotificationHistoryItem, idx: number) => {
              const { date, time } = formatDateTime(
                 item.SCHEDULETIME ?? item.SCHEDULESTARTTIME ?? undefined
              );
              const isDelivered = item.DELIVERYSTATUS === true || String(item.DELIVERYSTATUS).toLowerCase() === "true";
              const isRead = item.READSTATUS === true || String(item.READSTATUS).toLowerCase() === "true";
              return {
                id: `${item.TRANSACTIONID || activeAppId || activeCifId}-${item.NOTIFICATIONID || idx}-${item.SCHEDULETIME || idx}`,
                title:
                  item.MESSAGETITLE || (type === "sms" ? "SMS" : type === "whatsapp" ? "WhatsApp" : "Email"),
                date,
                time,
                status: isRead ? "Read" : isDelivered ? "Delivered" : "Pending",
                message: item.MESSAGETEXT || "",
                recipient: item.CONTACTADDRESS || "",
              };
            }
          );
          setHistoryList(formattedHistory);
        } else {
          setHistoryList([]);
        }
      } catch (err) {
        console.error("Error loading communication modal data:", err);
        const fallback = fallbackTemplatesConfig[type]?.templates || [];
        setActiveTemplates(fallback);
        setSelectedTemplateIndex(null);
        setMessageContent("");
      } finally {
        setLoadingTemplates(false);
        setLoadingHistory(false);
      }
    },
    [language, activeCifId, activeAppId, activeUpdateBy, customerDetails, followupDetails, smartView, getNotificationTypeCode, fetchTemplateContent, interpolateTemplate]
  );

  const handleOpenComm = (type: "sms" | "whatsapp" | "email") => {
    setCommType(type);
    setSelectedTemplateIndex(null);
    setMessageContent("");
    setOpenCommunicationModal(true);
    fetchCommunicationData(type);
  };

  /**
   * When user selects a template name (from dropdown or bottom cards):
   * Hits POST /api/Notification/getnotificationtemplate
   */
  const handleSelectTemplate = (index: number) => {
    setSelectedTemplateIndex(index);
    const selected = activeTemplates[index];
    if (selected) {
      fetchTemplateContent(selected.id, selected.title);
    }
  };

  /**
   * STEP 3: When user clicks "Send" button:
   * Hits POST /api/Notification/insertfollowupnotification
   */
  const handleSendMessage = async () => {
    if (selectedTemplateIndex === null || selectedTemplateIndex < 0 || !activeTemplates[selectedTemplateIndex]) {
      toast.error("Please select a template");
      return;
    }

    if (!messageContent || messageContent.trim().length <= 0) {
      toast.error("Message description cannot be empty");
      return;
    }

    setIsSending(true);
    const selectedTemplate = activeTemplates[selectedTemplateIndex];
    const typeCode = getNotificationTypeCode(commType);

    try {
      let currentContracts = loanContracts;
      if ((!currentContracts || currentContracts.length === 0) && activeCifId) {
        try {
          const fetched = await getCustomerContractsList({
            CIFID: activeCifId,
            language: language,
          });
          if (Array.isArray(fetched) && fetched.length > 0) {
            currentContracts = fetched;
            setLoanContracts(fetched);
          }
        } catch (e) {
          console.error("Error fetching loan contracts in handleSendMessage:", e);
        }
      }

      const resolved = resolveIds(currentContracts);

      const payload: InsertFollowupNotificationPayload = {
        // notificationid: Number(selectedTemplate?.id || 0),
        vB_NOTIFICATIONTYPE: Number(typeCode),
        notificationtext: messageContent,
        // cifid: resolved.cifId,    
        // appid: resolved.appId,    
        // idnumber: resolved.idNumber, 
        updateby: activeUpdateBy,
        notificationid: Number(selectedTemplate?.id || 3),
        cifid: 40403,
        // appcifid: 0,
        appid: 60364,
        idnumber: "string",
        // language: 1
      };

      const res = await insertFollowupNotification(payload);
      const now = new Date();
      const newHistoryItem: FormattedHistoryItem = {
        id: Date.now(),
        title: selectedTemplate?.title || currentModalTitle,
        date: formatDateKSA(now),
        time: now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
        status: "Sent",
      };

      setHistoryList((prev) => [newHistoryItem, ...prev]);
      toast.success(
        `${commType === "sms"
          ? "SMS"
          : commType === "whatsapp"
            ? "WhatsApp"
            : "Email"
        } sent successfully!`
      );

      // Close modal and reset state on successful send
      setOpenCommunicationModal(false);
      setSelectedTemplateIndex(null);
      setMessageContent("");

    } catch (err: any) {
      console.error("Error sending communication:", err);
      toast.error("Failed to send message, please try again");
    } finally {
      setIsSending(false);
    }
  };

  const currentModalTitle =
    commType === "sms"
      ? "Send SMS"
      : commType === "whatsapp"
        ? "Send WhatsApp"
        : "Send Email";

  return (
    <>
      {/* Top Action Bar Container */}
      <div className="relative group rounded-3xl p-[1px] bg-gradient-to-b from-gray-200 to-transparent dark:from-gray-800 transition-all duration-500 hover:shadow-[0_0_40px_-10px_rgba(15,142,221,0.15)]">
        <div className={`bg-white/80 dark:bg-gray-900/80 backdrop-blur-2xl rounded-[23px] ${compact ? "p-3 px-4" : "p-5"} border border-white/40 dark:border-gray-700/30 flex flex-wrap items-center justify-between gap-3 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]`}>
          {/* Left Communication Action Buttons */}
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (onBack) {
                  onBack();
                } else if (backUrl) {
                  router.push(backUrl);
                } else {
                  router.push("/dashboard/SmartView/Followup");
                }
              }}
              className="h-10 px-3.5 rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all flex items-center gap-2 cursor-pointer text-xs mr-1 shadow-xs font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              {backLabel}
            </Button>

            <Button
              onClick={() => setOpenCallModal(true)}
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm cursor-pointer transition-all active:scale-95"
            >
              <Phone className="w-4 h-4 fill-current" />
              Call
            </Button>

            <Button
              onClick={() => handleOpenComm("sms")}
              className="h-10 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-2 shadow-sm cursor-pointer transition-all active:scale-95"
            >
              <MessageSquare className="w-4 h-4" />
              SMS
            </Button>

            <Button
              onClick={() => handleOpenComm("whatsapp")}
              className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-2 shadow-sm cursor-pointer transition-all active:scale-95"
            >
              <MessageCircle className="w-4 h-4" />
              Whatsapp
            </Button>

            <Button
              onClick={() => handleOpenComm("email")}
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm cursor-pointer transition-all active:scale-95"
            >
              <Mail className="w-4 h-4" />
              Email
            </Button>
          </div>

          {/* Right Workflow Action Buttons */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={handleSmartViewClick}
              className="h-10 px-4 rounded-xl border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-xs font-semibold cursor-pointer shadow-xs transition-all active:scale-95"
            >
              Smart View
            </Button>

            <Button
              variant="outline"
              onClick={() => setOpenFollowUpModal(true)}
              className="h-10 px-4 rounded-xl border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-xs font-semibold cursor-pointer shadow-xs"
            >
             Add Follow up
            </Button>

            <Button
              type="button"
              onClick={() => setOpenAddCommentModal(true)}
              className="h-10 px-4 rounded-xl border border-cyan-600 dark:border-cyan-500 text-cyan-600 dark:text-cyan-400 bg-white dark:bg-gray-800 hover:bg-cyan-50 dark:hover:bg-cyan-900/30 text-xs font-semibold cursor-pointer shadow-xs transition-all active:scale-95 flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{language === 2 ? "ملاحظة" : "Comment"}</span>
            </Button>

            {isCaseEscalated ? (
              <Button
                type="button"
                onClick={() => setOpenEscalatedInfoModal(true)}
                className="h-10 px-5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-400 text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-95 flex items-center gap-2"
                title={language === 2 ? "الحالة مصعدة - انقر لعرض تفاصيل التصعيد" : "Case Escalated - Click to view escalation details"}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>
                <span>{language === 2 ? "تم التصعيد" : "Escalated"}</span>
              </Button>
            ) : (
              <Button
                onClick={() => setOpenEscalateModal(true)}
                className="h-10 px-6 rounded-xl bg-red-800 hover:bg-red-900 text-white text-xs font-bold shadow-sm cursor-pointer transition-all active:scale-95"
              >
                {language === 2 ? "تصعيد" : "Escalate"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {openCallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl rounded-2xl bg-[#f1f5f9] dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden text-gray-900 dark:text-white font-sans">
            <div className="bg-blue-600 text-white px-6 py-3.5 flex items-center justify-between font-bold text-base shadow-xs">
              <span>Make Call</span>
              <button
                onClick={() => setOpenCallModal(false)}
                className="hover:bg-white/20 p-1 rounded-lg transition-colors cursor-pointer text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-7 flex flex-col gap-6">
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-xs border border-gray-200/80 dark:border-gray-700/80 flex flex-col gap-2">
                  <p className="text-sm text-gray-700 dark:text-gray-300">
                    Customer full name:{" "}
                    <strong className="text-gray-900 dark:text-white uppercase font-bold">
                      {customerFullName}
                    </strong>
                  </p>
                  <p className="text-sm text-gray-700 dark:text-gray-300">
                    Customer contact number:{" "}
                    <strong className="text-gray-900 dark:text-white font-bold">
                      {customerContactNumber}
                    </strong>
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => setOpenCallModal(false)}
                    className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-sm transition-all active:scale-95 cursor-pointer"
                  >
                    Make A Call
                  </button>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col gap-3">
                <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">
                  History
                </h3>

                <div className="flex flex-col gap-2.5 max-h-[320px] overflow-y-auto pr-1">
                  {callHistory.length === 0 ? (
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200/80 dark:border-gray-700/80 text-xs text-gray-500 dark:text-gray-400 text-center">
                      No call history available.
                    </div>
                  ) : (
                    callHistory.map((item) => (
                      <div
                        key={item.id}
                        className="bg-white dark:bg-gray-800 rounded-xl p-3.5 border border-gray-200/80 dark:border-gray-700/80 shadow-2xs flex flex-col gap-1 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-gray-800 dark:text-gray-200">
                          <span>Call Duration: {item.duration}</span>
                          <span className="text-gray-500 dark:text-gray-400 font-normal text-[11px]">
                            {item.date} {item.time}
                          </span>
                        </div>
                        {item.status && (
                          <div className="text-gray-600 dark:text-gray-400 text-[11px]">
                            Status: <span className="font-semibold">{item.status}</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. DYNAMIC COMMUNICATION MODAL (SMS / WhatsApp / Email) */}
      {openCommunicationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-5xl rounded-2xl bg-[#f1f5f9] dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden text-gray-900 dark:text-white font-sans">
            <div className="bg-blue-600 text-white px-6 py-3.5 flex items-center justify-between font-bold text-base shadow-xs">
              <span>{currentModalTitle}</span>
              <button
                onClick={() => {
                  setOpenCommunicationModal(false);
                  setSelectedTemplateIndex(null);
                  setMessageContent("");
                }}
                className="hover:bg-white/20 p-1 rounded-lg transition-colors cursor-pointer text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Left Column */}
              <div className="md:col-span-7 flex flex-col gap-4">
                {/* Main Message Box */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-xs border border-gray-200/80 dark:border-gray-700/80 flex flex-col gap-3">
                  <p className="text-xs text-gray-700 dark:text-gray-300">
                    Customer full name::{" "}
                    <strong className="text-gray-900 dark:text-white uppercase font-bold">
                      {customerFullName}
                    </strong>
                  </p>

                  <p className="text-xs text-gray-700 dark:text-gray-300">
                    {commType === "email" ? "Email To: " : "To: "}
                    <strong className="text-gray-900 dark:text-white font-bold">
                      {commType === "email"
                        ? customerEmail
                        : customerContactNumber}
                    </strong>
                  </p>

                  {/* Template Text Content Box (Loaded dynamically from POST /api/Notification/getnotificationtemplate) */}
                  <div className="relative">
                    {loadingTemplateContent ? (
                      <div className="flex h-[120px] items-center justify-center p-4 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
                        <Loader2 className="w-5 h-5 animate-spin text-blue-600 mr-2" />
                        <span className="text-xs text-gray-500">
                          Fetching template from API...
                        </span>
                      </div>
                    ) : (
                      <textarea
                        value={messageContent}
                        onChange={(e) => setMessageContent(e.target.value)}
                        rows={4}
                        placeholder="Enter message text..."
                        className="w-full p-4 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300 whitespace-pre-line leading-relaxed min-h-[110px] resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                    )}
                  </div>
                </div>

                {/* Actions row: Select Template Dropdown & Send Button */}
                <div className="flex items-center justify-between gap-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        disabled={loadingTemplates}
                        className="px-3.5 py-2 rounded-xl border border-blue-500 text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-800 font-semibold text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-all disabled:opacity-60"
                      >
                        {loadingTemplates ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            Loading templates...
                          </>
                        ) : selectedTemplateIndex !== null &&
                          selectedTemplateIndex >= 0 &&
                          activeTemplates[selectedTemplateIndex] ? (
                          activeTemplates[selectedTemplateIndex].title
                        ) : (
                          "Select Template"
                        )}
                        <ChevronDown className="w-3.5 h-3.5 ml-1" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="w-64 max-h-60 overflow-y-auto bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-xl rounded-xl p-1"
                    >
                      {loadingTemplates ? (
                        <div className="flex items-center justify-center p-3 text-xs text-gray-500">
                          <Loader2 className="w-4 h-4 animate-spin text-blue-600 mr-2" />
                          Loading templates...
                        </div>
                      ) : activeTemplates.length === 0 ? (
                        <div className="p-3 text-center text-xs text-gray-500">
                          No templates found
                        </div>
                      ) : (
                        activeTemplates.map((tmpl, idx) => (
                          <DropdownMenuItem
                            key={tmpl.id || idx}
                            onClick={() => handleSelectTemplate(idx)}
                            className="flex items-center justify-between text-xs cursor-pointer py-2 px-3 rounded-lg hover:bg-blue-50 dark:hover:bg-gray-700"
                          >
                            <span className="font-medium truncate">
                              {tmpl.title}
                            </span>
                            {selectedTemplateIndex === idx && (
                              <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 ml-2" />
                            )}
                          </DropdownMenuItem>
                        ))
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Send Button: Hits POST /api/Notification/insertfollowupnotification */}
                  <Button
                    onClick={handleSendMessage}
                    disabled={
                      isSending ||
                      selectedTemplateIndex === null ||
                      selectedTemplateIndex < 0 ||
                      !messageContent ||
                      messageContent.trim().length <= 0
                    }
                    className="h-10 px-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-all active:scale-95 cursor-pointer flex items-center gap-2 disabled:opacity-50"
                  >
                    {isSending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      "Send"
                    )}
                  </Button>
                </div>
              </div>

              {/* Right Column: Dynamic History */}
              <div className="md:col-span-5 flex flex-col gap-3">
                <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">
                  History
                </h3>

                <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {loadingHistory ? (
                    <div className="flex items-center justify-center p-8 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                      <Loader2 className="w-5 h-5 animate-spin text-blue-600 mr-2" />
                      <span className="text-xs text-gray-500">
                        Loading history...
                      </span>
                    </div>
                  ) : historyList.length === 0 ? (
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200/80 dark:border-gray-700/80 text-center text-xs text-gray-500">
                      No communication history found.
                    </div>
                  ) : (
                    historyList.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="bg-white dark:bg-gray-800 rounded-xl p-3.5 border border-gray-200/80 dark:border-gray-700/80 shadow-2xs text-xs transition-all hover:border-gray-300"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-bold text-gray-800 dark:text-gray-200 truncate" title={item.title}>{item.title}</div>
                            <div className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">{item.date}{item.time ? ` · ${item.time}` : ""}</div>
                          </div>
                          <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${item.status === "Delivered" || item.status === "Read" ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"}`}>
                            {item.status}
                          </span>
                        </div>
                        {item.recipient && <div className="mt-2 text-[10px] text-gray-500 dark:text-gray-400">To: {item.recipient}</div>}
                        {item.message && <p className="mt-2 line-clamp-3 whitespace-pre-wrap leading-5 text-gray-600 dark:text-gray-300">{item.message}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. ADD FOLLOW UP MODAL */}
      <FollowUpModal
        isOpen={openFollowUpModal}
        onClose={() => setOpenFollowUpModal(false)}
        cifId={activeCifId ?? ""}
        followupData={followupDetails}
      />

      {/* 4. ESCALATE CASE MODAL */}
      <EscalateModal
        isOpen={openEscalateModal}
        onClose={() => setOpenEscalateModal(false)}
        cifId={activeCifId}
        tmcaRecId={
          followupDetails?.TMCARECID ??
          followupDetails?.tmcarecid ??
          followupDetails?.tmcaRecId ??
          customerDetails?.TMCARECID ??
          customerDetails?.tmcarecid ??
          customerDetails?.tmcaRecId ??
          smartView?.TMCARECID ??
          smartView?.tmcarecid ??
          smartView?.tmcaRecId ??
          null
        }
        customerDetails={customerDetails}
        followupDetails={followupDetails}
        loanContracts={loanContracts}
        onSuccess={(data) => {
          setEscalatedState({
            isEscalated: true,
            escalatedTo: data?.ESCALATEDTO || data?.escalatedTo || "Team",
            escalationDate:
              data?.ESCALATIONDATE || data?.escalationDate || new Date().toISOString(),
            expireDate: data?.EXPIREDATE || data?.expireDate || null,
            reason: data?.LCESCALATIONREASON || data?.reason || null,
          });
        }}
      />

      {/* 5. ESCALATED DETAILS INFO MODAL (When Case is Already Escalated) */}
      <EscalatedInfoModal
        isOpen={openEscalatedInfoModal}
        onClose={() => setOpenEscalatedInfoModal(false)}
        language={language}
        cifId={activeCifId}
        customerName={customerFullName}
        escalatedTo={resolvedEscalatedTo}
        escalationDate={resolvedEscalationDate}
        expireDate={resolvedExpireDate}
        reason={resolvedEscalationReason}
      />

      {/* 6. ADD LOAN COMMENT MODAL */}
      <AddLoanCommentModal
        isOpen={openAddCommentModal}
        onClose={() => setOpenAddCommentModal(false)}
        tmcaRecId={
          followupDetails?.TMCARECID ??
          followupDetails?.tmcarecid ??
          followupDetails?.tmcaRecId ??
          customerDetails?.TMCARECID
        }
        cifId={activeCifId}
        loanId={loanContracts?.[0]?.LOANID ?? followupDetails?.LOANID}
        appId={customerDetails?.APPID ?? followupDetails?.APPID}
        customerName={customerFullName}
        language={language}
        onSuccess={() => onCommentAdded?.()}
      />
    </>
  );
};
