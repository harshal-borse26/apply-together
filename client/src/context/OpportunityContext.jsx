import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { opportunityService } from '../services/opportunity.service.js';
import { getApiErrorMessage } from '../utils/apiError.js';
import { useAuth } from './AuthContext.jsx';
import { useGroup } from './GroupContext.jsx';

const OpportunityContext = createContext(null);

export const DEFAULT_FILTERS = {
  sort: 'newest',
  search: '',
  applicationType: '',
  deadlineStatus: '',
  page: 1,
  limit: 12,
};

const EMPTY_PAGINATION = { page: 1, limit: DEFAULT_FILTERS.limit, total: 0, totalPages: 0 };

const SEARCH_DEBOUNCE_MS = 300;

export const OpportunityProvider = ({ children }) => {
  const { user } = useAuth();
  const { group, isOwner: isGroupOwner } = useGroup();

  const [opportunities, setOpportunities] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');

  const [opportunity, setOpportunity] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Monotonic ids so a slow, stale response can never overwrite a newer one.
  const listReqRef = useRef(0);
  const detailReqRef = useRef(0);

  const clearOpportunities = useCallback(() => {
    listReqRef.current += 1;
    setOpportunities([]);
    setPagination(EMPTY_PAGINATION);
    setListLoading(false);
  }, []);

  const fetchOpportunities = useCallback(async () => {
    if (!group) {
      clearOpportunities();
      return;
    }

    const reqId = (listReqRef.current += 1);
    setListLoading(true);
    setListError('');
    try {
      const res = await opportunityService.getAll(group.id, filters);
      if (reqId !== listReqRef.current) return;
      setOpportunities(res.data?.opportunities || []);
      setPagination(res.data?.pagination || EMPTY_PAGINATION);
    } catch (err) {
      if (reqId !== listReqRef.current) return;
      setListError(getApiErrorMessage(err, 'Unable to load opportunities.'));
      setOpportunities([]);
      setPagination(EMPTY_PAGINATION);
    } finally {
      if (reqId === listReqRef.current) setListLoading(false);
    }
  }, [group, filters, clearOpportunities]);

  // Debounce so typing in the search box does not fire a request per keystroke.
  useEffect(() => {
    const delay = filters.search ? SEARCH_DEBOUNCE_MS : 0;
    const handle = setTimeout(fetchOpportunities, delay);
    return () => clearTimeout(handle);
  }, [fetchOpportunities, filters.search]);

  // Reset the shared list when the user switches to a different group.
  useEffect(() => {
    clearOpportunities();
    setFilters(DEFAULT_FILTERS);
  }, [group?.id, clearOpportunities]);

  const fetchOpportunity = useCallback(
    async (opportunityId) => {
      if (!group || !opportunityId) return null;

      const reqId = (detailReqRef.current += 1);
      setDetailLoading(true);
      setDetailError('');
      setOpportunity(null);
      try {
        const res = await opportunityService.getById(group.id, opportunityId);
        if (reqId !== detailReqRef.current) return null;
        const data = res.data?.opportunity || null;
        setOpportunity(data);
        return data;
      } catch (err) {
        if (reqId !== detailReqRef.current) return null;
        setDetailError(getApiErrorMessage(err, 'Unable to load this opportunity.'));
        return null;
      } finally {
        if (reqId === detailReqRef.current) setDetailLoading(false);
      }
    },
    [group]
  );

  const createOpportunity = useCallback(
    async (data) => {
      if (!group) throw new Error('You need a group to add opportunities.');
      const res = await opportunityService.create(group.id, data);
      return res.data?.opportunity;
    },
    [group]
  );

  const updateOpportunity = useCallback(
    async (opportunityId, data) => {
      if (!group) throw new Error('You need a group to edit opportunities.');
      const res = await opportunityService.update(group.id, opportunityId, data);
      const updated = res.data?.opportunity || null;
      setOpportunity((current) => (current && current.id === updated?.id ? updated : current));
      return updated;
    },
    [group]
  );

  const deleteOpportunity = useCallback(
    async (opportunityId) => {
      if (!group) throw new Error('You need a group to delete opportunities.');
      await opportunityService.delete(group.id, opportunityId);
      setOpportunity((current) => (current && current.id === opportunityId ? null : current));
    },
    [group]
  );

  const setFilter = useCallback((key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      // Any filter change returns to the first page of results.
      page: key === 'page' ? value : 1,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  /** Creator or group owner may edit/delete. Mirrors the API permission rules. */
  const canManageOpportunity = useCallback(
    (target) => {
      if (!target) return false;
      const creatorId = target.creator?.id || target.createdBy;
      const isCreator = Boolean(user && creatorId && String(creatorId) === String(user.id));
      return isCreator || isGroupOwner;
    },
    [user, isGroupOwner]
  );

  const value = useMemo(
    () => ({
      opportunities,
      pagination,
      filters,
      loading: listLoading,
      error: listError,
      refresh: fetchOpportunities,
      setFilter,
      resetFilters,

      opportunity,
      detailLoading,
      detailError,
      fetchOpportunity,

      createOpportunity,
      updateOpportunity,
      deleteOpportunity,
      canManageOpportunity,
    }),
    [
      opportunities,
      pagination,
      filters,
      listLoading,
      listError,
      fetchOpportunities,
      setFilter,
      resetFilters,
      opportunity,
      detailLoading,
      detailError,
      fetchOpportunity,
      createOpportunity,
      updateOpportunity,
      deleteOpportunity,
      canManageOpportunity,
    ]
  );

  return <OpportunityContext.Provider value={value}>{children}</OpportunityContext.Provider>;
};

export const useOpportunity = () => {
  const context = useContext(OpportunityContext);
  if (!context) {
    throw new Error('useOpportunity must be used within an OpportunityProvider');
  }
  return context;
};

export default OpportunityContext;
