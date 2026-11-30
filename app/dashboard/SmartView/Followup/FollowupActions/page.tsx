"use client";

import React, { useEffect, useState, useRef } from "react";
import { useSelector } from "react-redux";
import axios from "@/utils/axios";
import { dashboardParams, languageParams } from "@/lib/redux/slices/dashboardApplSlice";
import { toast } from "sonner";
import { User, AlertTriangle, CheckCircle2, MessageSquare, Clock, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

import { Actions } from "./components/Actions";
import { FinancialCustomerDetails } from "./components/FinancialCustomerDetails";
import { DemographicCustomerDetails } from "./components/DemographicCustomerDetails";
import { FollowUpHistoryTable } from "./components/FollowUpHistoryTable";

import {
  followupCustomerDetailsGet,
  followupDetailsGet,
  getNotificationNames,
  getNotificationTemplate,
  insertFollowupNotification,
  getAllNotifications,
  getMessageHistory,
  getCustomerContractsList,
  getCustomerContractDetails,
  getLoanComments,
  type LoanCommentItem,
} from "./HandlingAPIs";

export {
  followupCustomerDetailsGet,
  followupDetailsGet,
  getNotificationNames,
  getNotificationTemplate,
  insertFollowupNotification,
  getAllNotifications,
  getMessageHistory,
  getCustomerContractsList,
  getCustomerContractDetails,
};

const mergeNonEmpty = (
  ...sources: Array<Record<string, any> | null | undefined>
): Record<string, any> => {
  const result: Record<string, any> = {};
  for (const src of sources) {
    if (!src || typeof src !== "object") continue;
    for (const [key, val] of Object.entries(src)) {
      // Preserve 0 / false while skipping null, undefined, and empty strings
      if (val !== undefined && val !== null && val !== "") {
        result[key] = val;
      }
    }
  }
  return result;
};

export default function FollowupActionsPage() {
  const reduxParams = useSelector(dashboardParams);
  const selectedLanguage = useSelector(languageParams);
  const { user: authUser } = useAuth();
  const [comments, setComments] = useState<LoanCommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsRefresh, setCommentsRefresh] = useState(0);

  const [loading, setLoading] = useState(true);
  const [customerDetails, setCustomerDetails] = useState<Record<string, any>>({});
  const [followupDetails, setFollowupDetails] = useState<Record<string, any>>({});
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [loanContracts, setLoanContracts] = useState<any[]>([]);
  const [contractDetails, setContractDetails] = useState<Record<string, any>>({});
  const [cifId, setCifId] = useState<number | string | null>(null);
  const [selectedLoanId, setSelectedLoanId] = useState<number | string | null>(null);
  const [language, setLanguage] = useState<number>(1);
  const lastFetchedKeyRef = useRef<string>("");

  useEffect(() => {
    let activeCifId: number | string | null = null;
    let activeLang: number = selectedLanguage === "ar" ? 2 : 1;
    let initialCust: Record<string, any> = {};

    if (reduxParams && (reduxParams.CIFID !== undefined && reduxParams.CIFID !== null && reduxParams.CIFID !== "")) {
      activeCifId = reduxParams.CIFID;
      initialCust = { ...reduxParams };
      if (reduxParams.language) activeLang = reduxParams.language;
    } else if (reduxParams && (reduxParams.CifId || reduxParams.id)) {
      activeCifId = reduxParams.CifId || reduxParams.id;
      initialCust = { ...reduxParams };
      if (reduxParams.language) activeLang = reduxParams.language;
    } else {
      const saved = localStorage.getItem("followupParams");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.CIFID !== undefined && parsed.CIFID !== null && parsed.CIFID !== "") {
            activeCifId = parsed.CIFID;
          } else if (parsed.CifId || parsed.id) {
            activeCifId = parsed.CifId || parsed.id;
          }
          if (parsed.language) activeLang = parsed.language;
          initialCust = parsed;
        } catch (e) {
          console.error("Error parsing saved followup params", e);
        }
      }
    }

    let savedEscalation: any = null;
    if (typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem("currentEscalationData");
        if (stored) savedEscalation = JSON.parse(stored);
      } catch (e) {
        console.error("Error parsing saved escalation data", e);
      }
    }

    if (savedEscalation) {
      initialCust = { ...savedEscalation, ...initialCust };
    }

    if (Object.keys(initialCust).length > 0) {
      setCustomerDetails((prev) => ({ ...initialCust, ...prev }));
    }

    setCifId(activeCifId);
    setLanguage(activeLang);
    const paramLoanId =
      initialCust?.LOANID ?? initialCust?.LoanId ?? initialCust?.APPID ?? null;
    setSelectedLoanId(paramLoanId);

    if (activeCifId === null || activeCifId === undefined || activeCifId === "") {
      setLoading(false);
      return;
    }

    const fetchKey = `${activeCifId}-${activeLang}`;
    if (lastFetchedKeyRef.current === fetchKey) return;
    lastFetchedKeyRef.current = fetchKey;

    const loadData = async () => {
      setLoading(true);
      try {
        const queryParams = { CIFID: activeCifId ?? "", language: activeLang };

        const [custRes, folRes, contractsRes] = await Promise.all([
          followupCustomerDetailsGet(queryParams),
          followupDetailsGet(queryParams),
          getCustomerContractsList(queryParams),
        ]);

        if (Array.isArray(custRes) && custRes.length > 0) {
          setCustomerDetails((prev) => ({
            ...prev,
            ...custRes[0],
            ISESCALATED:
              custRes[0]?.ISESCALATED ?? prev?.ISESCALATED ?? savedEscalation?.ISESCALATED,
            ESCALATIONDATE:
              custRes[0]?.ESCALATIONDATE || prev?.ESCALATIONDATE || savedEscalation?.ESCALATIONDATE,
            EXPIREDATE:
              custRes[0]?.EXPIREDATE || prev?.EXPIREDATE || savedEscalation?.EXPIREDATE,
            ESCALATEDTO:
              custRes[0]?.ESCALATEDTO || prev?.ESCALATEDTO || savedEscalation?.ESCALATEDTO,
          }));
        } else if (custRes && typeof custRes === "object" && !(custRes as any).error) {
          setCustomerDetails((prev) => ({
            ...prev,
            ...custRes,
            ISESCALATED:
              (custRes as any)?.ISESCALATED ?? prev?.ISESCALATED ?? savedEscalation?.ISESCALATED,
            ESCALATIONDATE:
              (custRes as any)?.ESCALATIONDATE || prev?.ESCALATIONDATE || savedEscalation?.ESCALATIONDATE,
            EXPIREDATE:
              (custRes as any)?.EXPIREDATE || prev?.EXPIREDATE || savedEscalation?.EXPIREDATE,
            ESCALATEDTO:
              (custRes as any)?.ESCALATEDTO || prev?.ESCALATEDTO || savedEscalation?.ESCALATEDTO,
          }));
        }

        if (Array.isArray(folRes)) {
          setHistoryList(folRes);
          if (folRes.length > 0) {
            setFollowupDetails(folRes[0]);
          }
        } else if (folRes && typeof folRes === "object" && !(folRes as any).error) {
          setFollowupDetails(folRes);
          setHistoryList(Array.isArray((folRes as any).data) ? (folRes as any).data : [folRes]);
        }

        const contractsList = Array.isArray(contractsRes)
          ? contractsRes
          : contractsRes?.data && Array.isArray(contractsRes.data)
            ? contractsRes.data
            : [];
        setLoanContracts(contractsList);

        const matchedContract =
          contractsList.find(
            (c: any) =>
              paramLoanId !== null &&
              (String(c?.LOANID) === String(paramLoanId) ||
                String(c?.APPID) === String(paramLoanId))
          ) || contractsList[0];

        const targetLoanId = matchedContract?.LOANID ?? paramLoanId;
        if (targetLoanId !== null && targetLoanId !== undefined && targetLoanId !== "") {
          const detailRes = await getCustomerContractDetails({
            LOANID: targetLoanId,
            CIFID: activeCifId,
            language: activeLang,
          });
          if (detailRes) {
            setContractDetails(detailRes);
          }
        }
      } catch (err) {
        console.error("Error loading followup action data:", err);
        toast.error("Failed to load details");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [reduxParams, selectedLanguage]);

  const primaryContract =
    loanContracts.find(
      (c: any) =>
        selectedLoanId !== null &&
        (String(c?.LOANID) === String(selectedLoanId) ||
          String(c?.APPID) === String(selectedLoanId))
    ) ||
    loanContracts[0] ||
    null;

  const combinedData = mergeNonEmpty(
    followupDetails,
    customerDetails?.Summary?.[0],
    customerDetails?.Customer?.[0],
    customerDetails,
    primaryContract,
    contractDetails
  );

  // Customer primary attributes strictly from API/selection (no hardcoded fallbacks)
  const customerName =
    combinedData?.CUSTOMERNAME ||
    combinedData?.CustomerName ||
    combinedData?.CUSTOMERFULLNAME ||
    combinedData?.FULLNAME ||
    customerDetails?.CUSTOMERNAME ||
    customerDetails?.CustomerName ||
    "—";

  const displayCifId =
    combinedData?.CIFID ??
    combinedData?.CifId ??
    customerDetails?.CIFID ??
    customerDetails?.CifId ??
    cifId ??
    "—";

  useEffect(() => {
    const resolvedCif = Number(displayCifId);
    if (!resolvedCif || Number.isNaN(resolvedCif)) return;
    let cancelled = false;
    setCommentsLoading(true);
    getLoanComments({
      userid: String(authUser?.id || authUser?.Userid || authUser?.username || "sysadmin"),
      cifid: resolvedCif,
      loanid: Number(primaryContract?.LOANID || followupDetails?.LOANID || 0),
      language: selectedLanguage === "ar" ? 2 : 1,
    }).then((items) => {
      if (!cancelled) setComments(items.filter((item) => item.RECSTATUS !== false).slice(0, 5));
    }).catch((error) => {
      console.error("Failed to load detail comments:", error);
      if (!cancelled) setComments([]);
    }).finally(() => { if (!cancelled) setCommentsLoading(false); });
    return () => { cancelled = true; };
  }, [displayCifId, primaryContract?.LOANID, followupDetails?.LOANID, authUser, selectedLanguage, commentsRefresh]);

  const customerType =
    combinedData?.CUSTOMERTYPE ||
    combinedData?.CustomerType ||
    customerDetails?.CUSTOMERTYPE ||
    "—";

  const dpdVal = Number(combinedData?.DPD ?? combinedData?.dpd ?? 0);
  const isOverdue =
    dpdVal > 0 ||
    Number(
      combinedData?.PRINCIPALOVERDUE ??
        combinedData?.PrincipalOverdue ??
        combinedData?.TOTALOVERDUEAMOUNT ??
        0
    ) > 0;

  return (
    <div className="flex flex-col gap-6 font-sans">
      {/* Top Action Bar */}
      <Actions
        cifId={cifId}
        customerDetails={customerDetails}
        followupDetails={followupDetails}
        loanContracts={loanContracts}
        skipInitialContractsFetch={true}
        onCommentAdded={() => setCommentsRefresh((value) => value + 1)}
      />

      {/* Profile Header Banner with Top Gradient and Shadow */}
      <div className="relative overflow-hidden rounded-3xl border border-gray-200/60 dark:border-gray-800 bg-white dark:bg-gray-900 px-5 sm:px-6 py-5 shadow-xl dark:shadow-[0_10px_30px_-5px_rgba(0,0,0,0.6)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Top Gradient */}
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500" />

        <div className="flex items-center gap-4">
          {/* User Icon Avatar */}
          <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center shrink-0">
            <User className="w-6 h-6 text-gray-700 dark:text-gray-300" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                {customerName}
              </h2>
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">
              CIF ID: <span className="font-mono font-bold text-gray-800 dark:text-gray-200">{displayCifId}</span>
            </div>
          </div>

          {/* Divider */}
          <div className="hidden md:block h-8 w-px bg-gray-200 dark:bg-gray-700 mx-3" />

          {/* Customer Type */}
          <div className="hidden md:flex flex-col">
            <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">Customer Type</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 w-fit mt-0.5 shadow-2xs">
              {customerType}
            </span>
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-3">
          {isOverdue ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 dark:text-red-400 text-xs sm:text-sm font-bold shadow-2xs">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span>Overdue</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 dark:text-emerald-400 text-xs sm:text-sm font-bold shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Regular</span>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <FinancialCustomerDetails data={combinedData} />
            <DemographicCustomerDetails data={combinedData} />
          </div>

          {/* Follow Up History Records Table at the very bottom */}
          <FollowUpHistoryTable
            cifId={cifId}
            language={language}
            initialData={historyList}
          />
        </>
      )}

      {/* Keep comments after the detail content so they don't push the customer information down. */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
        <div className="h-1 bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500" />
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500"><MessageSquare className="h-4 w-4" /></span>
            <div><h3 className="text-sm font-bold text-gray-900 dark:text-white">Recent Comments</h3><p className="text-xs text-gray-500 dark:text-gray-400">Notes for this customer and loan</p></div>
          </div>
          <span className="rounded-full bg-gray-100 dark:bg-gray-800 px-2.5 py-1 text-xs font-semibold text-gray-600 dark:text-gray-300">{comments.length}</span>
        </div>
        {commentsLoading ? (
          <div className="flex items-center justify-center gap-2 px-5 py-8 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Loading comments…</div>
        ) : comments.length ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {comments.map((comment, index) => (
              <article key={comment.TLERECID ?? `${comment.MAKEDATE}-${index}`} className="px-5 py-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">{comment.FROMUSERNAME || comment.FROMUSERID || "Team member"}</span>
                  <span className="flex items-center gap-1 text-[11px] text-gray-500"><Clock className="h-3 w-3" />{comment.MAKEDATE ? formatCommentDate(comment.MAKEDATE) : ""}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700 dark:text-gray-300">{comment.COMMENTS}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {comment.ISTOEVERYONE && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">Visible to team</span>}
                  {comment.ISESCALATION && <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-600">Escalation</span>}
                </div>
              </article>
            ))}
          </div>
        ) : <p className="px-5 py-8 text-center text-sm text-gray-500">No comments yet. Use the Comment button above to add the first note.</p>}
      </section>
    </div>
  );
}

function formatCommentDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
