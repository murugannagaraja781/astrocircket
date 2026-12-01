import React, { useState, useMemo, useEffect } from 'react';
import axios from 'axios';
import {
    Box,
    Typography,
    Paper,
    Grid,
    Button,
    Chip,
    Avatar,
    Slider,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    IconButton,
    Tooltip,
    CircularProgress,
    Alert
} from '@mui/material';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import SportsCricketIcon from '@mui/icons-material/SportsCricket';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import FlashOnIcon from '@mui/icons-material/FlashOn';

import { runPrediction } from '../utils/predictionAdapter';
import { getActiveLagnaSlot, formatTimeOffset, isBatEligible, isBowlEligible } from '../utils/timelineEngine';
import { tamilSigns, signLords, signLordsTamil, nakshatraTamilMap, getSignId, getNakshatraLordHelper } from './RasiChart';

const SIGNS_LIST = [
    'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'
];

const NAKSHATRAS_LIST = [
    'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashirsha', 'Ardra',
    'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
    'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
    'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta',
    'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
];

// VisionPro Theme Colors
const themeColors = {
    primary: '#FF6F00',
    primaryGradient: 'linear-gradient(135deg, #FF6F00 0%, #FF8F00 100%)',
    strikerGreen: '#059669',
    strikerBg: '#ECFDF5',
    strikerBorder: '#A7F3D0',
    nonStrikerBlue: '#2563EB',
    nonStrikerBg: '#EFF6FF',
    nonStrikerBorder: '#BFDBFE',
    bowlerPurple: '#7C3AED',
    bowlerBg: '#F5F3FF',
    bowlerBorder: '#DDD6FE',
    cardBorder: 'rgba(0,0,0,0.08)'
};

const HeadToHeadAnalysis = ({
    teamAPlayers = [],
    teamBPlayers = [],
    teamAName = 'Team A',
    teamBName = 'Team B',
    matchChart = null,
    timelineData = null,
    batFirstTeam = 'teamA',
    matchStartTime = '19:30',
    matchDate = new Date().toISOString().split('T')[0],
    matchIstTime = '19:30',
    matchVenue = '',
    liveStrikerName = '',
    liveNonStrikerName = '',
    liveBowlerName = '',
    liveScoreText = '',
    token = null
}) => {
    // Captain Head-to-Head (Tara Bala) State & Quick Save
    const [captainAId, setCaptainAId] = useState('');
    const [captainBId, setCaptainBId] = useState('');
    const [captainCalcResult, setCaptainCalcResult] = useState(null);
    const [captainCalcLoading, setCaptainCalcLoading] = useState(false);
    const [captainSaveLoading, setCaptainSaveLoading] = useState(false);
    const [captainSaveStatus, setCaptainSaveStatus] = useState(null);

    const getPlayerKey = (p) => p?._id || p?.id || p?.name || '';

    useEffect(() => {
        const capA = teamAPlayers.find(p => /\(c\)/i.test(p.name || ''));
        setCaptainAId(capA ? getPlayerKey(capA) : (teamAPlayers[0] ? getPlayerKey(teamAPlayers[0]) : ''));
        setCaptainCalcResult(null);
        setCaptainSaveStatus(null);
    }, [teamAPlayers]);

    useEffect(() => {
        const capB = teamBPlayers.find(p => /\(c\)/i.test(p.name || ''));
        setCaptainBId(capB ? getPlayerKey(capB) : (teamBPlayers[0] ? getPlayerKey(teamBPlayers[0]) : ''));
        setCaptainCalcResult(null);
        setCaptainSaveStatus(null);
    }, [teamBPlayers]);

    const selectedCaptainA = useMemo(
        () => teamAPlayers.find(p => getPlayerKey(p) === captainAId) || null,
        [teamAPlayers, captainAId]
    );
    const selectedCaptainB = useMemo(
        () => teamBPlayers.find(p => getPlayerKey(p) === captainBId) || null,
        [teamBPlayers, captainBId]
    );

    const getBackendBaseUrl = () => import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');

    const handleCalculateCaptainH2H = async () => {
        if (!selectedCaptainA || !selectedCaptainB) return null;
        setCaptainCalcLoading(true);
        setCaptainSaveStatus(null);
        try {
            const res = await axios.post(`${getBackendBaseUrl()}/api/captain-astro/calculate`, {
                date: matchDate,
                time: matchIstTime || matchStartTime || '19:30',
                venue: matchVenue || 'Cricket Stadium',
                team1: teamAName,
                team1Captain: {
                    ...selectedCaptainA,
                    name: (selectedCaptainA.name || '').replace(/\s*\(c\)\s*/i, '').trim()
                },
                team2: teamBName,
                team2Captain: {
                    ...selectedCaptainB,
                    name: (selectedCaptainB.name || '').replace(/\s*\(c\)\s*/i, '').trim()
                }
            }, {
                headers: { 'x-auth-token': token || localStorage.getItem('token') }
            });
            if (res.data?.success) {
                setCaptainCalcResult(res.data.data);
                return res.data.data;
            }
        } catch (err) {
            setCaptainSaveStatus({ type: 'error', text: err.response?.data?.msg || 'Failed to calculate Captain Head-to-Head' });
        } finally {
            setCaptainCalcLoading(false);
        }
        return null;
    };

    const handleSaveCaptainH2H = async () => {
        setCaptainSaveLoading(true);
        setCaptainSaveStatus(null);
        try {
            let calc = captainCalcResult;
            if (!calc) {
                calc = await handleCalculateCaptainH2H();
            }
            if (!calc) return;

            const payload = {
                matchTitle: `${calc.team1.name} vs ${calc.team2.name}`,
                date: calc.date,
                time: calc.time,
                venue: calc.venue,
                matchMoon: calc.matchMoon,
                team1: calc.team1,
                team2: calc.team2,
                astroAdvantage: calc.advantage,
                predictedWinner: calc.favoredTeam || '',
                winner: calc.favoredTeam || 'Pending',
                notes: 'Saved from Match Analysis Head-to-Head',
                isCompleted: false
            };
            const res = await axios.post(`${getBackendBaseUrl()}/api/captain-astro/save`, payload, {
                headers: { 'x-auth-token': token || localStorage.getItem('token') }
            });
            if (res.data?.success) {
                setCaptainSaveStatus({
                    type: 'success',
                    text: `Saved to Captain Match Astro! (${calc.team1.name} vs ${calc.team2.name} • Favored: ${calc.favoredTeam || 'Neutral'})`
                });
            }
        } catch (err) {
            setCaptainSaveStatus({ type: 'error', text: err.response?.data?.msg || 'Failed to save Captain Head-to-Head' });
        } finally {
            setCaptainSaveLoading(false);
        }
    };
    // Determine batting & bowling teams based on toss/innings
    const isTeamABatting = batFirstTeam === 'teamA';
    // Auto-detect if live striker belongs to the 2nd-innings batting team
    const findPlayerByFuzzyName = (list, rawName, allowLastOnly = true) => {
        if (!rawName || !Array.isArray(list) || list.length === 0) return null;
        const cleanTarget = rawName.replace(/\(.*?\)/g, '').replace(/\*/g, '').trim().toLowerCase();
        if (!cleanTarget || cleanTarget === 'score not found') return null;

        const normalize = (n) => (n || '').replace(/\(.*?\)/g, '').trim().toLowerCase();
        // 1. Exact match
        let found = list.find(p => normalize(p.name) === cleanTarget);
        if (found) return found;
        // 2. Full substring match
        found = list.find(p => normalize(p.name).includes(cleanTarget) || cleanTarget.includes(normalize(p.name)));
        if (found) return found;
        // 3. First + Last token match (prevents "Rashid Khan" matching "Muhammad Rohid Khan")
        const parts = cleanTarget.split(/\s+/).filter(w => w.length > 1);
        if (parts.length >= 2) {
            const first = parts[0];
            const last = parts[parts.length - 1];
            found = list.find(p => {
                const pn = normalize(p.name);
                return pn.includes(first) && pn.includes(last);
            });
            if (found) return found;
        }
        // 4. Last-name word-boundary fallback (optional)
        if (allowLastOnly) {
            const longParts = cleanTarget.split(/\s+/).filter(w => w.length > 2);
            const last = longParts[longParts.length - 1];
            if (last) {
                const re = new RegExp(`\\b${last.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
                found = list.find(p => re.test(normalize(p.name)));
            }
        }
        return found || null;
    };

    const isLiveSecondInnings = useMemo(() => {
        const defaultBat = isTeamABatting ? teamAPlayers : teamBPlayers;
        const defaultBowl = isTeamABatting ? teamBPlayers : teamAPlayers;
        const defaultBatName = isTeamABatting ? teamAName : teamBName;
        const defaultBowlName = isTeamABatting ? teamBName : teamAName;

        // 1. Check live score team abbreviation (e.g. "MIE 92/4 (13.4)")
        if (liveScoreText) {
            const teamCodeMatch = liveScoreText.trim().match(/^([A-Za-z0-9]+)\s+\d+\/\d+/);
            if (teamCodeMatch) {
                const code = teamCodeMatch[1].toLowerCase();
                const matchesTeamName = (name) => {
                    const n = (name || '').toLowerCase();
                    if (n.includes(`(${code})`) || n.split(/\s+/).some(w => w === code)) return true;
                    const initials = n.replace(/\(.*?\)/g, '').trim().split(/\s+/).map(w => w[0]).join('');
                    return initials === code;
                };
                if (matchesTeamName(defaultBowlName) && !matchesTeamName(defaultBatName)) return true;
                if (matchesTeamName(defaultBatName) && !matchesTeamName(defaultBowlName)) return false;
            }
        }

        // 2. Strict match (exact / full-name / first+last) for striker & non-striker
        if (liveStrikerName) {
            if (findPlayerByFuzzyName(defaultBowl, liveStrikerName, false)) return true;
            if (findPlayerByFuzzyName(defaultBat, liveStrikerName, false)) return false;
        }
        if (liveNonStrikerName) {
            if (findPlayerByFuzzyName(defaultBowl, liveNonStrikerName, false)) return true;
            if (findPlayerByFuzzyName(defaultBat, liveNonStrikerName, false)) return false;
        }
        // 3. Check if live bowler is in defaultBat -> means defaultBat is currently bowling (2nd innings)
        if (liveBowlerName) {
            if (findPlayerByFuzzyName(defaultBat, liveBowlerName, false)) return true;
            if (findPlayerByFuzzyName(defaultBowl, liveBowlerName, false)) return false;
        }
        // 4. Last-name fallback
        if (liveStrikerName) {
            if (findPlayerByFuzzyName(defaultBowl, liveStrikerName, true)) return true;
            if (findPlayerByFuzzyName(defaultBat, liveStrikerName, true)) return false;
        }
        return false;
    }, [liveScoreText, liveStrikerName, liveNonStrikerName, liveBowlerName, isTeamABatting, teamAPlayers, teamBPlayers, teamAName, teamBName]);

    const effectiveBatTeamIsA = isLiveSecondInnings ? !isTeamABatting : isTeamABatting;
    const battingTeamPlayers = effectiveBatTeamIsA ? teamAPlayers : teamBPlayers;
    const bowlingTeamPlayers = effectiveBatTeamIsA ? teamBPlayers : teamAPlayers;
    const battingTeamName = effectiveBatTeamIsA ? teamAName : teamBName;
    const bowlingTeamName = effectiveBatTeamIsA ? teamBName : teamAName;

    // Local match chart state for automatic fallback when matchChart is not yet ready
    const [localMatchChart, setLocalMatchChart] = useState(null);

    useEffect(() => {
        if (matchChart) {
            setLocalMatchChart(matchChart);
            return;
        }

        // If no matchChart is provided, auto-fetch for the match time and date
        const fetchAutoChart = async () => {
            try {
                const now = new Date();
                const [hour, minute] = (matchStartTime || '19:30').split(':');
                const payload = {
                    day: now.getDate(),
                    month: now.getMonth() + 1,
                    year: now.getFullYear(),
                    hour: parseInt(hour, 10) || 19,
                    minute: parseInt(minute, 10) || 30,
                    latitude: 19.0760,
                    longitude: 72.8777,
                    timezone: 5.5,
                    ayanamsa: localStorage.getItem('preferredAyanamsa') || 'Lahiri'
                };
                const baseUrl = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');
                const res = await axios.post(`${baseUrl}/api/charts/birth-chart`, payload, {
                    headers: { 'x-auth-token': token || localStorage.getItem('token') }
                });
                if (res.data) {
                    setLocalMatchChart(res.data);
                }
            } catch (err) {
                console.warn('Auto match chart fetch warning:', err);
            }
        };

        fetchAutoChart();
    }, [matchChart, matchStartTime, token]);

    const effectiveMatchChart = matchChart || localMatchChart;

    // Filter eligible players (always include active live crease players regardless of role)
    const eligibleBatsmen = useMemo(() => {
        const liveS = findPlayerByFuzzyName(battingTeamPlayers, liveStrikerName);
        const liveNS = findPlayerByFuzzyName(battingTeamPlayers, liveNonStrikerName);
        return battingTeamPlayers.filter(p => isBatEligible(p.role) || (liveS && p.id === liveS.id) || (liveNS && p.id === liveNS.id));
    }, [battingTeamPlayers, liveStrikerName, liveNonStrikerName]);

    const eligibleBowlers = useMemo(() => {
        const liveB = findPlayerByFuzzyName(bowlingTeamPlayers, liveBowlerName);
        return bowlingTeamPlayers.filter(p => isBowlEligible(p.role) || (liveB && p.id === liveB.id));
    }, [bowlingTeamPlayers, liveBowlerName]);

    // Selection States
    const [strikerId, setStrikerId] = useState('');
    const [nonStrikerId, setNonStrikerId] = useState('');
    const [bowlerId, setBowlerId] = useState('');

    // Set Default Selections on mount / team change (prefer live Cricbuzz players if provided)
    useEffect(() => {
        const liveS = findPlayerByFuzzyName(eligibleBatsmen, liveStrikerName);
        const liveNS = findPlayerByFuzzyName(eligibleBatsmen, liveNonStrikerName);
        if (liveS) {
            setStrikerId(liveS.id);
        } else if (eligibleBatsmen.length > 0 && !eligibleBatsmen.some(p => p.id === strikerId)) {
            setStrikerId(eligibleBatsmen[0]?.id || '');
        }
        if (liveNS && liveNS.id !== (liveS?.id || strikerId)) {
            setNonStrikerId(liveNS.id);
        } else if (eligibleBatsmen.length > 1 && !eligibleBatsmen.some(p => p.id === nonStrikerId)) {
            setNonStrikerId(eligibleBatsmen[1]?.id || '');
        } else if (eligibleBatsmen.length > 0 && !eligibleBatsmen.some(p => p.id === nonStrikerId)) {
            setNonStrikerId(eligibleBatsmen[0]?.id || '');
        }
    }, [eligibleBatsmen, liveStrikerName, liveNonStrikerName]);

    useEffect(() => {
        const liveB = findPlayerByFuzzyName(eligibleBowlers, liveBowlerName);
        if (liveB) {
            setBowlerId(liveB.id);
        } else if (eligibleBowlers.length > 0 && !eligibleBowlers.some(p => p.id === bowlerId)) {
            setBowlerId(eligibleBowlers[0]?.id || '');
        }
    }, [eligibleBowlers, liveBowlerName]);

    // Timeline Offset in minutes (0 to 240 mins)
    const [timeOffsetMinutes, setTimeOffsetMinutes] = useState(0);
    const [autoSyncLiveOver, setAutoSyncLiveOver] = useState(true);

    const liveOverInfo = useMemo(() => {
        if (!liveScoreText) return null;
        const m = liveScoreText.match(/\((\d+(?:\.\d+)?)\)/);
        if (!m) return null;
        const raw = m[1];
        const [ovStr, ballStr] = raw.split('.');
        const overs = parseInt(ovStr, 10) || 0;
        const balls = parseInt(ballStr, 10) || 0;
        const oversFloat = overs + Math.min(balls, 6) / 6;
        const inningsBase = isLiveSecondInnings ? 100 : 0;
        const minutes = Math.min(240, Math.max(0, Math.round(inningsBase + Math.max(0, oversFloat - 1) * 4.7)));
        return { raw, oversFloat, minutes };
    }, [liveScoreText, isLiveSecondInnings]);

    useEffect(() => {
        if (autoSyncLiveOver && liveOverInfo) {
            setTimeOffsetMinutes(liveOverInfo.minutes);
        }
    }, [autoSyncLiveOver, liveOverInfo]);

    // Swap Striker and Non-Striker
    const handleSwapBatsmen = () => {
        const temp = strikerId;
        setStrikerId(nonStrikerId);
        setNonStrikerId(temp);
    };

    // Get Active Transit for the selected timeline minute
    const activeTransitSlot = useMemo(() => {
        if (!effectiveMatchChart) return null;
        const root = effectiveMatchChart.data || effectiveMatchChart;
        const timeline = root.lagnaTimeline || [];
        return getActiveLagnaSlot(timeline, timeOffsetMinutes);
    }, [effectiveMatchChart, timeOffsetMinutes]);

    // Create transit chart for real-time slot evaluation
    const slotTransitChart = useMemo(() => {
        if (!effectiveMatchChart || !activeTransitSlot) return null;
        const root = effectiveMatchChart.data || effectiveMatchChart;
        return {
            ...root,
            ascendant: {
                sign: { name: activeTransitSlot.lagna, lord: activeTransitSlot.lord },
                nakshatra: { name: activeTransitSlot.nakshatra, lord: activeTransitSlot.nakshatraLord }
            },
            ascendantSign: activeTransitSlot.lagna,
            ascendantLord: activeTransitSlot.lord,
            battingLagnaSign: activeTransitSlot.lagna,
            battingLagnaLord: activeTransitSlot.lord,
            bowlingLagnaSign: activeTransitSlot.lagna,
            bowlingLagnaLord: activeTransitSlot.lord,
            moonNakshatra: { name: activeTransitSlot.nakshatra, lord: activeTransitSlot.nakshatraLord },
            moonNakshatraLord: activeTransitSlot.nakshatraLord,
            planets: root.planets || {}
        };
    }, [effectiveMatchChart, activeTransitSlot]);

    // Find Selected Player Objects
    const striker = useMemo(() => battingTeamPlayers.find(p => p.id === strikerId), [battingTeamPlayers, strikerId]);
    const nonStriker = useMemo(() => battingTeamPlayers.find(p => p.id === nonStrikerId), [battingTeamPlayers, nonStrikerId]);
    const bowler = useMemo(() => bowlingTeamPlayers.find(p => p.id === bowlerId), [bowlingTeamPlayers, bowlerId]);

    // Compute Live Predictions for the 3 players at this exact slot
    const strikerPred = useMemo(() => {
        if (!striker || !slotTransitChart) return null;
        const chartData = striker.birthChart?.data || striker.birthChart || striker;
        return runPrediction({ ...chartData, role: striker.role }, slotTransitChart, "BAT");
    }, [striker, slotTransitChart]);

    const nonStrikerPred = useMemo(() => {
        if (!nonStriker || !slotTransitChart) return null;
        const chartData = nonStriker.birthChart?.data || nonStriker.birthChart || nonStriker;
        return runPrediction({ ...chartData, role: nonStriker.role }, slotTransitChart, "BAT");
    }, [nonStriker, slotTransitChart]);

    const bowlerPred = useMemo(() => {
        if (!bowler || !slotTransitChart) return null;
        const chartData = bowler.birthChart?.data || bowler.birthChart || bowler;
        return runPrediction({ ...chartData, role: bowler.role }, slotTransitChart, "BOWL");
    }, [bowler, slotTransitChart]);

    // Helper to get player Rasi Lord & Nakshatra Lord in Tamil
    const getPlayerAstroDetails = (player) => {
        if (!player) return { rasiLord: '-', nakLord: '-' };
        const chart = player.birthChart?.data || player.birthChart || player;
        if (!chart) return { rasiLord: '-', nakLord: '-' };

        let moonVal = null;
        if (chart.planets && (chart.planets.Moon !== undefined || chart.planets.moon !== undefined)) {
            moonVal = chart.planets.Moon !== undefined ? chart.planets.Moon : chart.planets.moon;
        } else if (chart.moonSign || chart.moonNakshatra) {
            moonVal = chart.moonSign;
        }

        let rasiLordName = '-';
        let nakLordName = '-';

        // 1. If Moon is a number (degree longitude)
        if (typeof moonVal === 'number') {
            const norm = ((moonVal % 360) + 360) % 360;
            const signIdx = Math.floor(norm / 30);
            const signNum = signIdx + 1;
            const nakIdx = Math.floor(norm / (360 / 27));
            const signName = SIGNS_LIST[signIdx];
            const nakName = NAKSHATRAS_LIST[nakIdx];

            const rLordEng = signLords[signNum] || signLords[signName] || '-';
            const nLordEng = getNakshatraLordHelper(nakName);

            rasiLordName = signLordsTamil[rLordEng] || rLordEng;
            nakLordName = signLordsTamil[nLordEng] || nLordEng;
        }
        // 2. If Moon is an object with properties
        else if (moonVal && typeof moonVal === 'object') {
            if (typeof moonVal.longitude === 'number') {
                const norm = ((moonVal.longitude % 360) + 360) % 360;
                const signIdx = Math.floor(norm / 30);
                const signNum = signIdx + 1;
                const nakIdx = Math.floor(norm / (360 / 27));
                const signName = SIGNS_LIST[signIdx];
                const nakName = NAKSHATRAS_LIST[nakIdx];

                const rLordEng = moonVal.signLord || signLords[signNum] || signLords[signName] || '-';
                const nLordEng = moonVal.nakshatraLord || getNakshatraLordHelper(nakName);

                rasiLordName = moonVal.signLordTamil || signLordsTamil[rLordEng] || rLordEng;
                nakLordName = moonVal.nakshatraLordTamil || signLordsTamil[nLordEng] || nLordEng;
            } else {
                const signName = moonVal.sign || moonVal.name || moonVal.english || '';
                const nakName = moonVal.nakshatra || chart.nakshatra?.name || chart.moonNakshatra?.name || chart.nakshatra || '';
                const rLordEng = moonVal.signLord || moonVal.lord || signLords[signName] || (getSignId(signName) ? signLords[getSignId(signName)] : '-');
                const nLordEng = moonVal.nakshatraLord || getNakshatraLordHelper(typeof nakName === 'string' ? nakName : (nakName.name || ''));

                rasiLordName = moonVal.lordTamil || moonVal.signLordTamil || signLordsTamil[rLordEng] || rLordEng;
                nakLordName = moonVal.nakshatraLordTamil || signLordsTamil[nLordEng] || nLordEng;
            }
        } else if (typeof moonVal === 'string') {
            const sId = getSignId(moonVal);
            if (sId) {
                const rLordEng = signLords[sId];
                rasiLordName = signLordsTamil[rLordEng] || rLordEng;
            }
        }

        // Direct fallback from chart properties
        if ((!rasiLordName || rasiLordName === '-') && chart.rasiLord) {
            rasiLordName = signLordsTamil[chart.rasiLord] || chart.rasiLord;
        }
        if ((!rasiLordName || rasiLordName === '-') && chart.rasiSign) {
            const sId = getSignId(chart.rasiSign);
            if (sId) {
                const rLordEng = signLords[sId];
                rasiLordName = signLordsTamil[rLordEng] || rLordEng;
            }
        }
        if ((!nakLordName || nakLordName === '-') && chart.nakshatraLord) {
            nakLordName = signLordsTamil[chart.nakshatraLord] || chart.nakshatraLord;
        }
        if ((!nakLordName || nakLordName === '-') && (chart.nakshatra || chart.moonNakshatra)) {
            const nName = typeof chart.nakshatra === 'string' ? chart.nakshatra : (chart.nakshatra?.name || chart.moonNakshatra?.name || chart.moonNakshatra || '');
            const nLordEng = getNakshatraLordHelper(nName);
            nakLordName = signLordsTamil[nLordEng] || nLordEng;
        }

        return { rasiLord: rasiLordName || '-', nakLord: nakLordName || '-' };
    };

    const strikerAstro = getPlayerAstroDetails(striker);
    const nonStrikerAstro = getPlayerAstroDetails(nonStriker);
    const bowlerAstro = getPlayerAstroDetails(bowler);

    // Scores
    const strikerScore = strikerPred?.score ?? 0;
    const nonStrikerScore = nonStrikerPred?.score ?? 0;
    const bowlerScore = bowlerPred?.score ?? 0;

    // Head-to-Head Verdict & Tactical Advice
    const getMatchupVerdict = (batScore, bowlScore, batName, bowlName) => {
        const diff = batScore - bowlScore;
        if (diff >= 4) {
            return {
                title: '🟢 ஸ்ட்ரைக்கர் ஆதிக்கம் (Striker High Advantage)',
                color: '#059669',
                bg: '#ECFDF5',
                border: '#A7F3D0',
                desc: `${batName || 'பேட்ஸ்மேனுக்கு'} சாதகமான கிரக நிலை! பவுண்டரிகள் அடிக்க மற்றும் அதிக ரன் குவிக்க நல்ல வாய்ப்பு உள்ளது.`,
                tip: 'அதிரடி ஆட்டம் (Aggressive Batting Recommended)'
            };
        } else if (diff <= -4) {
            return {
                title: '🔴 விக்கெட் ஆபத்து (High Dismissal Risk)',
                color: '#DC2626',
                bg: '#FEF2F2',
                border: '#FECACA',
                desc: `${bowlName || 'பவுலருக்கு'} உச்ச புள்ளிகள்! ${batName || 'பேட்ஸ்மேன்'} கவனமாக விளையாட வேண்டும், விக்கெட் விழும் வாய்ப்பு அதிகம்!`,
                tip: 'தற்காப்பு ஆட்டம் & ஸ்ட்ரைக் ரொட்டேஷன் (Caution Required)'
            };
        } else {
            return {
                title: '🟡 சமபல போட்டி (Even Contest / 50-50)',
                color: '#D97706',
                bg: '#FFFBEB',
                border: '#FDE68A',
                desc: `இருவருக்கும் சமமான கிரக பலம். டாட் பால்கள் மற்றும் ஸ்ட்ரைக் ரொட்டேஷன் எதிர்பார்க்கலாம்.`,
                tip: 'சமபல மோதல் (Balanced Contest)'
            };
        }
    };

    const strikerVerdict = getMatchupVerdict(strikerScore, bowlerScore, striker?.name, bowler?.name);
    const nonStrikerVerdict = getMatchupVerdict(nonStrikerScore, bowlerScore, nonStriker?.name, bowler?.name);

    // Power Share percentages for visual bar
    const calculatePowerShare = (score1, score2) => {
        const s1 = Math.max(0, score1 + 10);
        const s2 = Math.max(0, score2 + 10);
        const total = s1 + s2;
        if (total === 0) return { p1: 50, p2: 50 };
        return {
            p1: Math.round((s1 / total) * 100),
            p2: Math.round((s2 / total) * 100)
        };
    };

    const strikerPower = calculatePowerShare(strikerScore, bowlerScore);
    const nonStrikerPower = calculatePowerShare(nonStrikerScore, bowlerScore);

    return (
        <Box sx={{ p: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2, bgcolor: '#FAFBFD', minHeight: '100%' }}>
            {/* 👑 Captain Head-to-Head (Tara Bala) Selector & Quick Save */}
            <Paper elevation={0} sx={{ p: 2, borderRadius: '16px', border: '2px solid rgba(99, 102, 241, 0.25)', bgcolor: '#FFFFFF' }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 1.5 }}>
                    <Box>
                        <Typography variant="subtitle1" fontWeight="800" sx={{ color: '#312E81' }}>
                            👑 Captain Head-to-Head (தாரா பலம் & Quick Save)
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            {matchDate} • {matchIstTime || matchStartTime} IST {matchVenue ? `• ${matchVenue}` : ''}
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        <Button
                            size="small"
                            variant="outlined"
                            onClick={handleCalculateCaptainH2H}
                            disabled={!selectedCaptainA || !selectedCaptainB || captainCalcLoading}
                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, borderColor: '#6366F1', color: '#4F46E5' }}
                        >
                            {captainCalcLoading ? <CircularProgress size={16} sx={{ mr: 0.8 }} /> : '🔮 '}
                            {captainCalcLoading ? 'Checking...' : 'Check Captain H2H'}
                        </Button>
                        <Button
                            size="small"
                            variant="contained"
                            onClick={handleSaveCaptainH2H}
                            disabled={!selectedCaptainA || !selectedCaptainB || captainCalcLoading || captainSaveLoading}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                background: 'linear-gradient(90deg, #4F46E5 0%, #7C3AED 100%)',
                                color: '#fff'
                            }}
                        >
                            {captainSaveLoading ? <CircularProgress size={16} sx={{ color: '#fff', mr: 0.8 }} /> : '💾 '}
                            {captainSaveLoading ? 'Saving...' : 'Save Captain H2H'}
                        </Button>
                    </Box>
                </Box>

                <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                        <FormControl fullWidth size="small">
                            <InputLabel>{teamAName} Captain</InputLabel>
                            <Select
                                value={captainAId}
                                label={`${teamAName} Captain`}
                                onChange={(e) => { setCaptainAId(e.target.value); setCaptainCalcResult(null); }}
                            >
                                {teamAPlayers.map(p => (
                                    <MenuItem key={getPlayerKey(p)} value={getPlayerKey(p)}>
                                        {p.name} {p.role ? `(${p.role})` : ''}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <FormControl fullWidth size="small">
                            <InputLabel>{teamBName} Captain</InputLabel>
                            <Select
                                value={captainBId}
                                label={`${teamBName} Captain`}
                                onChange={(e) => { setCaptainBId(e.target.value); setCaptainCalcResult(null); }}
                            >
                                {teamBPlayers.map(p => (
                                    <MenuItem key={getPlayerKey(p)} value={getPlayerKey(p)}>
                                        {p.name} {p.role ? `(${p.role})` : ''}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>

                {captainCalcResult && (
                    <Box sx={{ mt: 2, p: 1.5, borderRadius: '12px', bgcolor: '#F5F3FF', border: '1px solid #DDD6FE' }}>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                            <Chip
                                size="small"
                                label={`🌙 Match Moon: ${captainCalcResult.matchMoon?.starNo ? `#${captainCalcResult.matchMoon.starNo} ` : ''}${captainCalcResult.matchMoon?.nakshatraTamil || captainCalcResult.matchMoon?.nakshatra} (${captainCalcResult.matchMoon?.rasiTamil || captainCalcResult.matchMoon?.rasi})`}
                                sx={{ bgcolor: '#EDE9FE', color: '#5B21B6', fontWeight: 700 }}
                            />
                            <Chip
                                size="small"
                                label={`🏆 Edge: ${captainCalcResult.favoredTeam || 'Neutral'} (${captainCalcResult.advantage || ''})`}
                                sx={{ bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 800 }}
                            />
                        </Box>
                        <Grid container spacing={1.5}>
                            {[captainCalcResult.team1, captainCalcResult.team2].map((t, idx) => (
                                <Grid item xs={12} sm={6} key={idx}>
                                    <Box sx={{ p: 1.2, borderRadius: '10px', bgcolor: '#fff', border: '1px solid #E2E8F0' }}>
                                        <Typography variant="caption" fontWeight="800" color="#1E293B" display="block">
                                            {t.name} • 👑 {t.captain?.name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" display="block">
                                            ⭐ {t.captain?.starNo ? `#${t.captain.starNo} ` : ''}{t.captain?.nakshatraTamil || t.captain?.nakshatra} ({t.captain?.rasiTamil || t.captain?.rasi})
                                        </Typography>
                                        <Typography variant="caption" fontWeight="700" sx={{ color: (t.captain?.score || 0) >= 7 ? '#059669' : '#DC2626' }}>
                                            {t.captain?.distance ? `${t.captain.distance}-வது நட்சத்திரம் • ` : ''}தாரா: {t.captain?.taraTamil || t.captain?.taraName} ({t.captain?.score ?? '-'}/10)
                                        </Typography>
                                    </Box>
                                </Grid>
                            ))}
                        </Grid>
                    </Box>
                )}

                {captainSaveStatus && (
                    <Alert severity={captainSaveStatus.type} sx={{ mt: 1.5, borderRadius: '10px' }}>
                        {captainSaveStatus.text}
                    </Alert>
                )}
            </Paper>

            {/* Header: Title & Time Controller */}
            <Paper elevation={0} sx={{ p: 2, borderRadius: '16px', border: `1px solid ${themeColors.cardBorder}`, bgcolor: '#ffffff' }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar sx={{ bgcolor: '#FF6F00', width: 44, height: 44 }}>
                            <FlashOnIcon />
                        </Avatar>
                        <Box>
                            <Typography variant="h6" fontWeight="bold" sx={{ color: '#1E293B', fontSize: { xs: '1rem', sm: '1.25rem' }, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                <span>⚔️ Head to Head (2 பேட்ஸ்மேன் vs 1 பவுலர்)</span>
                                {liveScoreText && liveScoreText !== 'score not found' && (
                                    <Chip
                                        size="small"
                                        label={`🔴 LIVE: ${liveScoreText}`}
                                        sx={{ bgcolor: '#ECFDF5', color: '#059669', border: '1px solid #10B981', fontWeight: 800, fontSize: '0.72rem' }}
                                    />
                                )}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                {battingTeamName} (Batting) vs {bowlingTeamName} (Bowling) | நேரடி மோதல் பகுப்பாய்வு
                            </Typography>
                        </Box>
                    </Box>

                    {/* Quick Phase Buttons */}
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        {liveOverInfo && (
                            <Button
                                size="small"
                                variant={autoSyncLiveOver ? "contained" : "outlined"}
                                onClick={() => {
                                    setAutoSyncLiveOver(true);
                                    setTimeOffsetMinutes(liveOverInfo.minutes);
                                }}
                                sx={{ borderRadius: '20px', textTransform: 'none', fontSize: '0.75rem', fontWeight: 'bold', bgcolor: autoSyncLiveOver ? '#DC2626' : 'transparent', borderColor: '#DC2626', color: autoSyncLiveOver ? '#fff' : '#DC2626' }}
                            >
                                🔴 Live ஓவர் {liveOverInfo.raw} ({liveOverInfo.minutes}m)
                            </Button>
                        )}
                        <Button
                            size="small"
                            variant={!autoSyncLiveOver && timeOffsetMinutes === 0 ? "contained" : "outlined"}
                            onClick={() => { setAutoSyncLiveOver(false); setTimeOffsetMinutes(0); }}
                            sx={{ borderRadius: '20px', textTransform: 'none', fontSize: '0.75rem', bgcolor: !autoSyncLiveOver && timeOffsetMinutes === 0 ? '#FF6F00' : 'transparent', borderColor: '#FF6F00', color: !autoSyncLiveOver && timeOffsetMinutes === 0 ? '#fff' : '#FF6F00' }}
                        >
                            ⚡ ஓவர் 1 (0m)
                        </Button>
                        <Button
                            size="small"
                            variant={!autoSyncLiveOver && timeOffsetMinutes === 25 ? "contained" : "outlined"}
                            onClick={() => { setAutoSyncLiveOver(false); setTimeOffsetMinutes(25); }}
                            sx={{ borderRadius: '20px', textTransform: 'none', fontSize: '0.75rem', bgcolor: !autoSyncLiveOver && timeOffsetMinutes === 25 ? '#FF6F00' : 'transparent', borderColor: '#FF6F00', color: !autoSyncLiveOver && timeOffsetMinutes === 25 ? '#fff' : '#FF6F00' }}
                        >
                            🛡️ பவர்பிளே ஓவர் 6 (25m)
                        </Button>
                        <Button
                            size="small"
                            variant={!autoSyncLiveOver && timeOffsetMinutes === 60 ? "contained" : "outlined"}
                            onClick={() => { setAutoSyncLiveOver(false); setTimeOffsetMinutes(60); }}
                            sx={{ borderRadius: '20px', textTransform: 'none', fontSize: '0.75rem', bgcolor: !autoSyncLiveOver && timeOffsetMinutes === 60 ? '#FF6F00' : 'transparent', borderColor: '#FF6F00', color: !autoSyncLiveOver && timeOffsetMinutes === 60 ? '#fff' : '#FF6F00' }}
                        >
                            🎯 மிடில் ஓவர் 14 (60m)
                        </Button>
                        <Button
                            size="small"
                            variant={!autoSyncLiveOver && timeOffsetMinutes === 85 ? "contained" : "outlined"}
                            onClick={() => { setAutoSyncLiveOver(false); setTimeOffsetMinutes(85); }}
                            sx={{ borderRadius: '20px', textTransform: 'none', fontSize: '0.75rem', bgcolor: !autoSyncLiveOver && timeOffsetMinutes === 85 ? '#FF6F00' : 'transparent', borderColor: '#FF6F00', color: !autoSyncLiveOver && timeOffsetMinutes === 85 ? '#fff' : '#FF6F00' }}
                        >
                            🔥 டெத் ஓவர் 19 (85m)
                        </Button>
                    </Box>
                </Box>

                {/* Timeline Slider & Active Transit Slot */}
                <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <AccessTimeIcon sx={{ color: '#FF6F00', fontSize: 20 }} />
                            <Typography variant="body2" fontWeight="700" color="#1E293B">
                                மேட்ச் நேரம்: {formatTimeOffset(matchStartTime, timeOffsetMinutes)} ({timeOffsetMinutes} நிமிடம்)
                            </Typography>
                        </Box>
                        {activeTransitSlot && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                <Chip
                                    label={`லக்னம்: ${activeTransitSlot.lagna} (${signLordsTamil[activeTransitSlot.lord] || activeTransitSlot.lord})`}
                                    size="small"
                                    sx={{ bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 'bold', fontSize: '0.72rem' }}
                                />
                                <Chip
                                    label={`நட்சத்திரம்: ${nakshatraTamilMap[activeTransitSlot.nakshatra] || activeTransitSlot.nakshatra} (${signLordsTamil[activeTransitSlot.nakshatraLord] || activeTransitSlot.nakshatraLord})`}
                                    size="small"
                                    sx={{ bgcolor: '#E0E7FF', color: '#3730A3', fontWeight: 'bold', fontSize: '0.72rem' }}
                                />
                            </Box>
                        )}
                    </Box>
                    <Slider
                        value={timeOffsetMinutes}
                        min={0}
                        max={240}
                        step={1}
                        onChange={(e, val) => { setAutoSyncLiveOver(false); setTimeOffsetMinutes(val); }}
                        sx={{
                            color: '#FF6F00',
                            '& .MuiSlider-thumb': {
                                width: 16,
                                height: 16,
                                bgcolor: '#FF6F00',
                                '&:hover, &.Mui-focusVisible': {
                                    boxShadow: '0 0 0 8px rgba(255, 111, 0, 0.16)'
                                }
                            },
                            '& .MuiSlider-rail': { bgcolor: '#CBD5E1' }
                        }}
                    />
                </Box>
            </Paper>

            {/* 3-Card Player Selector: Striker + Non-Striker + Bowler */}
            <Grid container spacing={2}>
                {/* 1. Striker Batsman */}
                <Grid item xs={12} md={4}>
                    <Paper
                        elevation={0}
                        sx={{
                            p: 2,
                            borderRadius: '16px',
                            bgcolor: themeColors.strikerBg,
                            border: `2px solid ${themeColors.strikerBorder}`,
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1.5
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <SportsCricketIcon sx={{ color: themeColors.strikerGreen }} />
                                <Typography variant="subtitle2" fontWeight="bold" sx={{ color: themeColors.strikerGreen }}>
                                    🏏 ஸ்ட்ரைக்கர் (Striker)
                                </Typography>
                            </Box>
                            <Chip
                                label={`புள்ளிகள்: B:${strikerScore}`}
                                size="small"
                                sx={{
                                    bgcolor: strikerScore >= 2 ? '#059669' : strikerScore >= 1 ? '#10B981' : '#6B7280',
                                    color: 'white',
                                    fontWeight: 'bold'
                                }}
                            />
                        </Box>

                        <FormControl fullWidth size="small" sx={{ bgcolor: 'white', borderRadius: '8px' }}>
                            <InputLabel>ஸ்ட்ரைக்கரைத் தேர்ந்தெடு</InputLabel>
                            <Select
                                value={strikerId}
                                label="ஸ்ட்ரைக்கரைத் தேர்ந்தெடு"
                                onChange={(e) => setStrikerId(e.target.value)}
                            >
                                {eligibleBatsmen.map((p) => (
                                    <MenuItem key={p.id} value={p.id}>
                                        {p.name} ({p.role || 'BAT'})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {striker && (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8, p: 1.2, bgcolor: 'white', borderRadius: '10px', border: '1px solid #D1FAE5' }}>
                                <Typography variant="body2" fontWeight="bold" color="#1E293B">
                                    {striker.name}
                                </Typography>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                                    <span style={{ color: '#4B5563', fontWeight: 600 }}>ராசி அதிபதி:</span>
                                    <span style={{ color: '#047857', fontWeight: 'bold', fontSize: '0.88rem' }}>{strikerAstro.rasiLord}</span>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                                    <span style={{ color: '#4B5563', fontWeight: 600 }}>நட்சத்திர அதிபதி:</span>
                                    <span style={{ color: '#1D4ED8', fontWeight: 'bold', fontSize: '0.88rem' }}>{strikerAstro.nakLord}</span>
                                </Box>
                            </Box>
                        )}
                    </Paper>
                </Grid>

                {/* 2. Non-Striker Batsman */}
                <Grid item xs={12} md={4}>
                    <Paper
                        elevation={0}
                        sx={{
                            p: 2,
                            borderRadius: '16px',
                            bgcolor: themeColors.nonStrikerBg,
                            border: `2px solid ${themeColors.nonStrikerBorder}`,
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1.5,
                            position: 'relative'
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="subtitle2" fontWeight="bold" sx={{ color: themeColors.nonStrikerBlue }}>
                                    🏃 நான்-ஸ்ட்ரைக்கர் (Non-Striker)
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Tooltip title="Swap Striker & Non-Striker">
                                    <IconButton
                                        size="small"
                                        onClick={handleSwapBatsmen}
                                        sx={{ bgcolor: '#DBEAFE', color: '#1D4ED8', '&:hover': { bgcolor: '#BFDBFE' } }}
                                    >
                                        <SwapHorizIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                                <Chip
                                    label={`புள்ளிகள்: B:${nonStrikerScore}`}
                                    size="small"
                                    sx={{
                                        bgcolor: nonStrikerScore >= 2 ? '#2563EB' : nonStrikerScore >= 1 ? '#3B82F6' : '#6B7280',
                                        color: 'white',
                                        fontWeight: 'bold'
                                    }}
                                />
                            </Box>
                        </Box>

                        <FormControl fullWidth size="small" sx={{ bgcolor: 'white', borderRadius: '8px' }}>
                            <InputLabel>நான்-ஸ்ட்ரைக்கரைத் தேர்ந்தெடு</InputLabel>
                            <Select
                                value={nonStrikerId}
                                label="நான்-ஸ்ட்ரைக்கரைத் தேர்ந்தெடு"
                                onChange={(e) => setNonStrikerId(e.target.value)}
                            >
                                {eligibleBatsmen.map((p) => (
                                    <MenuItem key={p.id} value={p.id}>
                                        {p.name} ({p.role || 'BAT'})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {nonStriker && (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8, p: 1.2, bgcolor: 'white', borderRadius: '10px', border: '1px solid #DBEAFE' }}>
                                <Typography variant="body2" fontWeight="bold" color="#1E293B">
                                    {nonStriker.name}
                                </Typography>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                                    <span style={{ color: '#4B5563', fontWeight: 600 }}>ராசி அதிபதி:</span>
                                    <span style={{ color: '#047857', fontWeight: 'bold', fontSize: '0.88rem' }}>{nonStrikerAstro.rasiLord}</span>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                                    <span style={{ color: '#4B5563', fontWeight: 600 }}>நட்சத்திர அதிபதி:</span>
                                    <span style={{ color: '#1D4ED8', fontWeight: 'bold', fontSize: '0.88rem' }}>{nonStrikerAstro.nakLord}</span>
                                </Box>
                            </Box>
                        )}
                    </Paper>
                </Grid>

                {/* 3. Bowler */}
                <Grid item xs={12} md={4}>
                    <Paper
                        elevation={0}
                        sx={{
                            p: 2,
                            borderRadius: '16px',
                            bgcolor: themeColors.bowlerBg,
                            border: `2px solid ${themeColors.bowlerBorder}`,
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1.5
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="subtitle2" fontWeight="bold" sx={{ color: themeColors.bowlerPurple }}>
                                    🥎 பந்துவீச்சாளர் (Active Bowler)
                                </Typography>
                            </Box>
                            <Chip
                                label={`புள்ளிகள்: Bo:${bowlerScore}`}
                                size="small"
                                sx={{
                                    bgcolor: bowlerScore >= 2 ? '#7C3AED' : bowlerScore >= 1 ? '#8B5CF6' : '#6B7280',
                                    color: 'white',
                                    fontWeight: 'bold'
                                }}
                            />
                        </Box>

                        <FormControl fullWidth size="small" sx={{ bgcolor: 'white', borderRadius: '8px' }}>
                            <InputLabel>பவுலரைத் தேர்ந்தெடு</InputLabel>
                            <Select
                                value={bowlerId}
                                label="பவுலரைத் தேர்ந்தெடு"
                                onChange={(e) => setBowlerId(e.target.value)}
                            >
                                {eligibleBowlers.map((p) => (
                                    <MenuItem key={p.id} value={p.id}>
                                        {p.name} ({p.role || 'BOWL'})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {bowler && (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8, p: 1.2, bgcolor: 'white', borderRadius: '10px', border: '1px solid #EDE9FE' }}>
                                <Typography variant="body2" fontWeight="bold" color="#1E293B">
                                    {bowler.name}
                                </Typography>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                                    <span style={{ color: '#4B5563', fontWeight: 600 }}>ராசி அதிபதி:</span>
                                    <span style={{ color: '#047857', fontWeight: 'bold', fontSize: '0.88rem' }}>{bowlerAstro.rasiLord}</span>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                                    <span style={{ color: '#4B5563', fontWeight: 600 }}>நட்சத்திர அதிபதி:</span>
                                    <span style={{ color: '#1D4ED8', fontWeight: 'bold', fontSize: '0.88rem' }}>{bowlerAstro.nakLord}</span>
                                </Box>
                            </Box>
                        )}
                    </Paper>
                </Grid>
            </Grid>

            {/* Direct Clash Analysis: Striker & Non-Striker vs Bowler */}
            <Paper elevation={0} sx={{ p: 2.5, borderRadius: '16px', border: `1px solid ${themeColors.cardBorder}`, bgcolor: '#ffffff' }}>
                <Typography variant="subtitle1" fontWeight="bold" sx={{ color: '#1E293B', mb: 2 }}>
                    🔥 நேரடி மோதல் பகுப்பாய்வு: {striker?.name || 'ஸ்ட்ரைக்கர்'} & {nonStriker?.name || 'நான்-ஸ்ட்ரைக்கர்'} vs {bowler?.name || 'பவுலர்'}
                </Typography>

                {/* Striker Comparative Power Bar */}
                <Box sx={{ mb: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.8 }}>
                        <Typography variant="body2" fontWeight="700" sx={{ color: themeColors.strikerGreen }}>
                            ⚡ {striker?.name || 'ஸ்ட்ரைக்கர்'}: {strikerPower.p1}% பேட்டிங் பலம் (B:{strikerScore})
                        </Typography>
                        <Typography variant="body2" fontWeight="700" sx={{ color: themeColors.bowlerPurple }}>
                            🥎 {bowler?.name || 'பவுலர்'}: {strikerPower.p2}% பவுலிங் பலம் (Bo:{bowlerScore})
                        </Typography>
                    </Box>
                    <Box sx={{ width: '100%', height: 12, bgcolor: '#EDE9FE', borderRadius: '6px', overflow: 'hidden', display: 'flex' }}>
                        <Box sx={{ width: `${strikerPower.p1}%`, bgcolor: '#10B981', transition: 'width 0.4s ease' }} />
                        <Box sx={{ width: `${strikerPower.p2}%`, bgcolor: '#8B5CF6', transition: 'width 0.4s ease' }} />
                    </Box>
                </Box>

                {/* Non-Striker Comparative Power Bar */}
                {nonStriker && (
                    <Box sx={{ mb: 2.5 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.8 }}>
                            <Typography variant="body2" fontWeight="700" sx={{ color: themeColors.nonStrikerBlue }}>
                                🏃 {nonStriker?.name || 'நான்-ஸ்ட்ரைக்கர்'}: {nonStrikerPower.p1}% பேட்டிங் பலம் (B:{nonStrikerScore})
                            </Typography>
                            <Typography variant="body2" fontWeight="700" sx={{ color: themeColors.bowlerPurple }}>
                                🥎 {bowler?.name || 'பவுலர்'}: {nonStrikerPower.p2}% பவுலிங் பலம் (Bo:{bowlerScore})
                            </Typography>
                        </Box>
                        <Box sx={{ width: '100%', height: 12, bgcolor: '#EDE9FE', borderRadius: '6px', overflow: 'hidden', display: 'flex' }}>
                            <Box sx={{ width: `${nonStrikerPower.p1}%`, bgcolor: '#3B82F6', transition: 'width 0.4s ease' }} />
                            <Box sx={{ width: `${nonStrikerPower.p2}%`, bgcolor: '#8B5CF6', transition: 'width 0.4s ease' }} />
                        </Box>
                    </Box>
                )}

                {/* Verdict Card */}
                <Box sx={{ p: 2, borderRadius: '12px', bgcolor: strikerVerdict.bg, border: `1.5px solid ${strikerVerdict.border}`, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                        <Typography variant="subtitle2" fontWeight="bold" sx={{ color: strikerVerdict.color }}>
                            {strikerVerdict.title}
                        </Typography>
                        <Chip label={strikerVerdict.tip} size="small" sx={{ bgcolor: strikerVerdict.color, color: 'white', fontWeight: 'bold', fontSize: '0.72rem' }} />
                    </Box>
                    <Typography variant="body2" sx={{ color: '#374151', fontSize: '0.85rem' }}>
                        {strikerVerdict.desc}
                    </Typography>
                </Box>
            </Paper>

            {/* Non-Striker & Rotation Analysis */}
            <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: '16px', border: `1px solid ${themeColors.cardBorder}`, bgcolor: '#ffffff', height: '100%' }}>
                        <Typography variant="subtitle2" fontWeight="bold" sx={{ color: '#1E293B', mb: 1 }}>
                            🔄 ஸ்ட்ரைக் சுழற்சி (Non-Striker on Strike): {nonStriker?.name} vs {bowler?.name}
                        </Typography>
                        <Box sx={{ p: 1.5, borderRadius: '10px', bgcolor: nonStrikerVerdict.bg, border: `1px solid ${nonStrikerVerdict.border}` }}>
                            <Typography variant="caption" fontWeight="bold" sx={{ color: nonStrikerVerdict.color, display: 'block', mb: 0.5 }}>
                                {nonStrikerVerdict.title}
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#4B5563', fontSize: '0.8rem' }}>
                                {nonStrikerVerdict.desc}
                            </Typography>
                        </Box>
                    </Paper>
                </Grid>

                <Grid item xs={12} md={6}>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: '16px', border: `1px solid ${themeColors.cardBorder}`, bgcolor: '#ffffff', height: '100%' }}>
                        <Typography variant="subtitle2" fontWeight="bold" sx={{ color: '#1E293B', mb: 1 }}>
                            📋 ஜோதிடப் பொருத்தம் (Astrological Synergy Summary)
                        </Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.8rem' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, bgcolor: '#F8FAFC', borderRadius: '8px' }}>
                                <span style={{ fontWeight: 600 }}>🏏 ஸ்ட்ரைக்கர் ({striker?.name || 'Player'}):</span>
                                <span>
                                    ராசி அதிபதி: <strong style={{ color: '#047857' }}>{strikerAstro.rasiLord}</strong> | நட்சத்திர அதிபதி: <strong style={{ color: '#1D4ED8' }}>{strikerAstro.nakLord}</strong>
                                </span>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, bgcolor: '#F8FAFC', borderRadius: '8px' }}>
                                <span style={{ fontWeight: 600 }}>🏃 நான்-ஸ்ட்ரைக்கர் ({nonStriker?.name || 'Player'}):</span>
                                <span>
                                    ராசி அதிபதி: <strong style={{ color: '#047857' }}>{nonStrikerAstro.rasiLord}</strong> | நட்சத்திர அதிபதி: <strong style={{ color: '#1D4ED8' }}>{nonStrikerAstro.nakLord}</strong>
                                </span>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, bgcolor: '#F8FAFC', borderRadius: '8px' }}>
                                <span style={{ fontWeight: 600 }}>🥎 பவுலர் ({bowler?.name || 'Player'}):</span>
                                <span>
                                    ராசி அதிபதி: <strong style={{ color: '#7C3AED' }}>{bowlerAstro.rasiLord}</strong> | நட்சத்திர அதிபதி: <strong style={{ color: '#1D4ED8' }}>{bowlerAstro.nakLord}</strong>
                                </span>
                            </Box>
                        </Box>
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
};

export default HeadToHeadAnalysis;
