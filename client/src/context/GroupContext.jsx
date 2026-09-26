import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { groupService } from '../services/group.service.js';
import { useAuth } from './AuthContext.jsx';

const GroupContext = createContext(null);

export const GroupProvider = ({ children }) => {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [role, setRole] = useState(null);
  const [inviteCode, setInviteCode] = useState(null);
  const [loading, setLoading] = useState(true);
  const initialised = useRef(false);

  const clearGroup = useCallback(() => {
    setGroup(null);
    setMembers([]);
    setRole(null);
    setInviteCode(null);
  }, []);

  const applyGroupState = useCallback((data = {}) => {
    setGroup(data.group ?? null);
    setMembers(data.members ?? []);
    setRole(data.role ?? null);
    if (!data.group) setInviteCode(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!user?.groupId) {
      clearGroup();
      return null;
    }
    try {
      const res = await groupService.getMyGroup();
      applyGroupState(res.data);
      return res.data;
    } catch {
      clearGroup();
      return null;
    }
  }, [user?.groupId, clearGroup, applyGroupState]);

  useEffect(() => {
    if (authLoading) return undefined;
    let cancelled = false;
    (async () => {
      if (!initialised.current) setLoading(true);
      await refresh();
      if (cancelled) return;
      initialised.current = true;
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, refresh]);

  const createGroup = useCallback(
    async (name) => {
      const res = await groupService.create({ name });
      applyGroupState(res.data);
      await refreshUser();
      return res.data;
    },
    [applyGroupState, refreshUser]
  );

  const joinGroup = useCallback(
    async (inviteCodeInput) => {
      const res = await groupService.join({ inviteCode: inviteCodeInput });
      applyGroupState(res.data);
      await refreshUser();
      return res.data;
    },
    [applyGroupState, refreshUser]
  );

  const leaveGroup = useCallback(async () => {
    const res = await groupService.leave();
    clearGroup();
    await refreshUser();
    return res.data;
  }, [clearGroup, refreshUser]);

  const removeMember = useCallback(async (userId) => {
    const res = await groupService.removeMember(userId);
    if (Array.isArray(res.data.members)) setMembers(res.data.members);
    return res.data;
  }, []);

  const loadInvite = useCallback(async () => {
    const res = await groupService.getInvite();
    setInviteCode(res.data.inviteCode);
    return res.data.inviteCode;
  }, []);

  const value = useMemo(
    () => ({
      group,
      members,
      role,
      inviteCode,
      loading,
      hasGroup: !!group,
      isOwner: role === 'owner',
      refresh,
      createGroup,
      joinGroup,
      leaveGroup,
      removeMember,
      loadInvite,
    }),
    [group, members, role, inviteCode, loading, refresh, createGroup, joinGroup, leaveGroup, removeMember, loadInvite]
  );

  return <GroupContext.Provider value={value}>{children}</GroupContext.Provider>;
};

export const useGroup = () => {
  const context = useContext(GroupContext);
  if (!context) {
    throw new Error('useGroup must be used within a GroupProvider');
  }
  return context;
};

export default GroupContext;
