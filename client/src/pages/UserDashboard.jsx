import React, { useContext, useState, useEffect, useMemo, useRef } from 'react';
// Force Rebuild v2
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import RasiChart, { tamilSigns, signLords, signLordsTamil, nakshatraTamilMap, getSignId, planetShortTamilMap } from '../components/RasiChart';
import MatchPredictionControl from '../components/MatchPredictionControl';
import MatchMomentumChart from '../components/MatchMomentumChart';
import HeadToHeadAnalysis from '../components/HeadToHeadAnalysis';
import LeagueManager from '../components/LeagueManager';
import AdminPredictionManager from '../components/AdminPredictionManager';
import CaptainMatchAstro from '../components/CaptainMatchAstro';
import { runPrediction } from '../utils/predictionAdapter';
import { setPlayers } from '../redux/slices/playerSlice';
import { calculatePredictions, clearPredictions, clearMatchChart, setBatFirstTeam, setMatchChart as setReduxMatchChart } from '../redux/slices/predictionSlice';
import { isBatEligible, isBowlEligible } from '../utils/timelineEngine';
import {
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Paper, Typography, Box, TextField, InputAdornment, TablePagination,
    Select, MenuItem, FormControl, InputLabel, Collapse, IconButton,
    Container, AppBar, Toolbar, Avatar, Chip, Grid, Card, CardContent, Button,
    CircularProgress, Alert, Tabs, Tab, Divider, useMediaQuery, useTheme,
    Dialog, DialogTitle, DialogContent, DialogActions, Tooltip, Switch, Checkbox, Slide,
    Breadcrumbs, Link, Popover, List, ListItem, ListItemIcon, ListItemText, ListItemButton,
    InputBase
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PublicIcon from '@mui/icons-material/Public';
import SportsCricketIcon from '@mui/icons-material/SportsCricket';
import GridOnIcon from '@mui/icons-material/GridOn';
import CloseIcon from '@mui/icons-material/Close';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import FolderIcon from '@mui/icons-material/Folder';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import GroupsIcon from '@mui/icons-material/Groups';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import FilterListIcon from '@mui/icons-material/FilterList';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ErrorBoundary from '../components/ErrorBoundary';

// --- COLOR PALETTE (YELLOW + ORANGE PURE APP THEME) ---
const visionPro = {
    background: '#FFFBF5', // Soft off-white / light cream
    paper: '#FFFFFF', // Pure white cards
    primary: '#FFC107', // Warm Golden Yellow
    secondary: '#FF6F00', // Deep Orange
    accent: '#FFD54F', // Light Yellow accent
    text: '#212121', // Near-black charcoal
    textSecondary: '#616161', // Muted dark gray
    border: 'rgba(0, 0, 0, 0.08)', // Subtle border
    success: '#4CAF50', // Success Green
    warning: '#FF9800', // Amber Warning
    error: '#F44336', // Error Red
    gradientPrimary: 'linear-gradient(90deg, #FFC107 0%, #FF6F00 100%)', // Yellow to Orange
    gradientWarm: 'linear-gradient(135deg, #FFD54F 0%, #FF6F00 100%)', // Subtle warm gradient
};

const PLANET_TAMIL_SHORT = {
    'Sun': 'சூரி',
    'Moon': 'சந்',
    'Mars': 'செவ்',
    'Mercury': 'புத',
    'Jupiter': 'குரு',
    'Venus': 'சுக்',
    'Saturn': 'சனி',
    'Rahu': 'ராகு',
    'Ketu': 'கேது',
    'Unknown': '??'
};

const renderGroupedBadges = (matches, type) => {
    if (!matches || matches.length === 0) return null;

    const grouped = matches.reduce((acc, curr) => {
        const lord = typeof curr === 'object' ? curr.lord : curr;
        const idx = typeof curr === 'object' ? curr.index : null;
        if (!acc[lord]) acc[lord] = [];
        if (idx && !acc[lord].includes(idx)) acc[lord].push(idx);
        return acc;
    }, {});

    return Object.entries(grouped).map(([lord, indices]) => {
        const tamilName = PLANET_TAMIL_SHORT[lord] || lord;
        const prefix = type === 'lagna' ? 'L' : 'N';
        const indicesText = indices.length > 0 ? ` ${prefix}${indices.sort((a, b) => a - b).join(',')}` : '';
        const label = `${tamilName}${indicesText}`;

        return (
            <Box
                key={`${type}-${lord}`}
                sx={{
                    minWidth: 24,
                    height: 20,
                    px: 0.6,
                    borderRadius: '4px',
                    bgcolor: type === 'lagna' ? '#FFC107' : '#00897B',
                    color: type === 'lagna' ? '#000' : '#fff',
                    fontSize: '0.62rem',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid',
                    borderColor: type === 'lagna' ? '#FFA000' : '#00695C',
                    flexShrink: 0
                }}
            >
                {label}
            </Box>
        );
    });
};

// --- HELPERS ---
const getFlag = (player) => {
    const tz = player.timezone || '';
    const place = player.birthPlace || '';
    if (tz.includes('Kolkata') || place.includes('India') || place.includes('Mumbai') || place.includes('Pune')) return '🇮🇳';
    if (tz.includes('Australia') || place.includes('Australia')) return '🇦🇺';
    if (tz.includes('London') || place.includes('UK') || place.includes('England')) return '🇬🇧';
    if (tz.includes('Johannesburg') || place.includes('South Africa')) return '🇿🇦';
    if (tz.includes('Auckland') || place.includes('New Zealand')) return '🇳🇿';
    if (tz.includes('Colombo') || place.includes('Sri Lanka')) return '🇱🇰';
    if (tz.includes('Karachi') || place.includes('Pakistan')) return '🇵🇰';
    if (tz.includes('Dhaka') || place.includes('Bangladesh')) return '🇧🇩';
    if (tz.includes('USA') || place.includes('New_York')) return '🇺🇸';
    if (place.includes('West Indies')) return '🌴';
    if (place.includes('Afghanistan')) return '🇦🇫';
    return '🏳️';
};

// Role Icon Helper
const getRoleIcon = (role) => {
    if (!role) return '👤';
    const r = role.toLowerCase();
    if (r === 'batsman' || r === 'batter' || r === 'bat') return '🏏'; // Bat
    if (r === 'bowler' || r === 'bowl') return '🥎'; // Ball
    if (r === 'all rounder' || r === 'all-rounder' || r === 'all') return '⚔️'; // Swords
    if (r === 'wk-batsman' || r === 'wicketkeeper' || r === 'wk') return '🧤'; // Gloves
    return '👤';
};

// Rule Verification Checklist Component
const RuleChecklist = ({ logs, role }) => {
    const allRules = [
        { id: 1, name: "Zig-Zag", tamil: "ஜிக்-ஜாக்" },
        { id: 2, name: "Direct", tamil: "நேரடி விதி" },
        { id: 3, name: "Star", tamil: "நட்சத்திர விதி" },
        { id: 4, name: "Conjunction", tamil: "சேர்க்கை விதி" },
        { id: 5, name: "Same House", tamil: "ஒரே ராசி" },
        { id: 6, name: "Match Rasi Home", tamil: "ராசி அதிபதி வீடு" },
        { id: 7, name: "Rahu/Ketu Player", tamil: "ராகு/கேது விதி" },
        { id: 8, name: "Lagna", tamil: "லக்ன விதி" },
        { id: 9, name: "Double Lord", tamil: "மேட்ச் ராசி" },
        { id: 10, name: "Spl Rule", tamil: "சிறப்பு விதி" },
    ];

    return (
        <Box sx={{ mt: 1, mb: 2, border: '1px solid #333', borderRadius: 1, p: 1.5, bgcolor: '#000' }}>
            <Typography variant="overline" sx={{ color: '#aaa', mb: 1, display: 'block', letterSpacing: 1 }}>
                {role} Rule Analysis Checklist
            </Typography>
            <Grid container spacing={1}>
                {allRules.map(rule => {
                    const ruleIdEn = `Rule ${rule.id}:`;
                    const ruleIdTa = `விதி ${rule.id}:`;

                    const logMatch = logs?.find(l =>
                        (typeof l === 'string' && (l.includes(ruleIdEn) || l.includes(ruleIdTa))) ||
                        (typeof l === 'object' && (l.en?.includes(ruleIdEn) || l.ta?.includes(ruleIdTa)))
                    );

                    const isApplied = !!logMatch;
                    const logStr = logMatch ? (typeof logMatch === 'object' ? logMatch.en : logMatch) : '';
                    const scoreText = logStr.match(/\(([+-]?\d+)\)/)?.[1] || '';

                    return (
                        <Grid item xs={12} sm={6} key={rule.id}>
                            <Box sx={{ display: 'flex', alignItems: 'center', opacity: isApplied ? 1 : 0.4 }}>
                                {isApplied ? (
                                    <CheckCircleIcon sx={{ fontSize: 16, color: '#10B981', mr: 1 }} />
                                ) : (
                                    <CancelIcon sx={{ fontSize: 16, color: '#EF4444', mr: 1 }} />
                                )}
                                <Typography sx={{ fontSize: '0.75rem', color: isApplied ? '#10B981' : '#888', flex: 1 }}>
                                    {rule.id}. {rule.tamil} ({rule.name})
                                </Typography>
                                {isApplied && (
                                    <Chip label={scoreText ? `${scoreText}` : 'OK'} size="small" sx={{ height: 16, fontSize: '0.6rem', bgcolor: '#10B981', color: '#fff' }} />
                                )}
                            </Box>
                        </Grid>
                    );
                })}
            </Grid>
        </Box>
    );
};

// --- SUB-COMPONENTS ---

// Prediction Chip
const PredictionChip = ({ score, type, report = [] }) => {
    let color = 'default';
    let label = 'Neutral';

    if (score >= 2) { color = 'success'; label = 'Excellent'; }
    else if (score >= 1) { color = 'primary'; label = 'Good'; }
    else if (score < 0) { color = 'error'; label = 'Sure Flop'; }
    else { color = 'error'; label = 'Flop'; }

    return (
        <Tooltip title={
            <div className="text-xs">
                {report && report.map((r, i) => (
                    <div key={i}>
                        • {typeof r === 'object' ? `${r.en} / ${r.ta}` : r}
                    </div>
                ))}
                {(!report || report.length === 0) && "No rules matched (Flop)"}
            </div>
        } arrow placement="top">
            <Chip
                label={`${type}: ${score ?? 0} (${label})`}
                size="small"
                color={color}
                variant={score !== undefined ? 'filled' : 'outlined'}
                sx={{ mr: 1, fontWeight: 'bold' }}
            />
        </Tooltip>
    );
};

// Helper to find Star Lord if missing from API
const getNakshatraLordHelper = (nakshatraName) => {
    if (!nakshatraName) return '-';

    const lordMap = {
        'Ashwini': 'Ketu', 'Bharani': 'Venus', 'Krittika': 'Sun',
        'Rohini': 'Moon', 'Mrigashirsha': 'Mars', 'Ardra': 'Rahu',
        'Punarvasu': 'Jupiter', 'Pushya': 'Saturn', 'Ashlesha': 'Mercury',
        'Magha': 'Ketu', 'Purva Phalguni': 'Venus', 'Uttara Phalguni': 'Sun',
        'Hasta': 'Moon', 'Chitra': 'Mars', 'Swati': 'Rahu', 'Svati': 'Rahu',
        'Vishakha': 'Jupiter', 'Anuradha': 'Saturn', 'Jyeshtha': 'Mercury',
        'Mula': 'Ketu', 'Purva Ashadha': 'Venus', 'Uttara Ashadha': 'Sun',
        'Shravana': 'Moon', 'Dhanishta': 'Mars', 'Shatabhisha': 'Rahu',
        'Purva Bhadrapada': 'Jupiter', 'Uttara Bhadrapada': 'Saturn', 'Revati': 'Mercury',
        // Tamil spellings
        'அசுவினி': 'Ketu', 'பரணி': 'Venus', 'கார்த்திகை': 'Sun',
        'ரோகிணி': 'Moon', 'மிருகசீரிடம்': 'Mars', 'திருவாதிரை': 'Rahu',
        'புனர்பூசம்': 'Jupiter', 'பூசம்': 'Saturn', 'ஆயில்யம்': 'Mercury',
        'மகம்': 'Ketu', 'பூரம்': 'Venus', 'உத்திரம்': 'Sun',
        'அஸ்தம்': 'Moon', 'சித்திரை': 'Mars', 'சுவாதி': 'Rahu',
        'விசாகம்': 'Jupiter', 'அனுஷம்': 'Saturn', 'கேட்டை': 'Mercury',
        'மூலம்': 'Ketu', 'பூராடம்': 'Venus', 'உத்திராடம்': 'Sun',
        'திருவோணம்': 'Moon', 'அவிட்டம்': 'Mars', 'சதயம்': 'Rahu',
        'பூரட்டாதி': 'Jupiter', 'உத்திரட்டாதி': 'Saturn', 'ரேவதி': 'Mercury'
    };

    for (const [key, val] of Object.entries(lordMap)) {
        if (nakshatraName.includes(key)) return val;
    }
    return '-';
};

const translateLordToTamil = (lord) => {
    if (!lord || lord === '-') return '-';
    const str = String(lord).trim();
    if (signLordsTamil[str]) return signLordsTamil[str];
    if (planetFullTamilMap[str]) return planetFullTamilMap[str];
    return str;
};

const dignityTamilMap = {
    'Exalted': 'உச்சம்',
    'Debilitated': 'நீசம்',
    'Own House': 'ஆட்சி',
    'Own': 'ஆட்சி',
    'Moolatrikona': 'மூலத்திரிகோணம்',
    'Friendly': 'நட்பு',
    'Friend': 'நட்பு',
    'Enemy': 'பகை',
    'Neutral': 'சமம்',
    'Great Friend': 'அதி நட்பு',
    'Great Enemy': 'அதி பகை'
};

// 1. Planetary Details Table
const PlanetaryTable = ({ planets, hideHeader = false }) => {
    let pList = [];
    if (!planets) {
        return (
            <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography color="text.secondary">
                    No Planetary Data Available (தரவு இல்லை)
                </Typography>
            </Box>
        );
    }

    if (Array.isArray(planets)) {
        pList = [...planets];
    } else if (typeof planets === 'object') {
        const root = planets.data || planets;

        if (Array.isArray(root.formattedPlanets) && root.formattedPlanets.length > 0) {
            pList = [...root.formattedPlanets];
        } else if (Array.isArray(planets.formattedPlanets) && planets.formattedPlanets.length > 0) {
            pList = [...planets.formattedPlanets];
        } else if (Array.isArray(root.planets) && root.planets.length > 0) {
            pList = [...root.planets];
        } else if (root.planets && typeof root.planets === 'object') {
            const entries = Object.entries(root.planets).filter(([k]) => k !== 'ascendant' && k !== 'ayanamsa' && k !== 'panchangam' && k !== 'data');
            pList = entries.map(([k, v]) => ({
                name: k,
                planetName: k,
                ...(typeof v === 'object' ? v : { longitude: v })
            }));
        } else {
            const entries = Object.entries(root).filter(([k]) => k !== 'ascendant' && k !== 'ayanamsa' && k !== 'panchangam' && k !== 'data' && k !== 'formattedPlanets' && k !== 'planets');
            pList = entries.map(([k, v]) => ({
                name: k,
                planetName: k,
                ...(typeof v === 'object' ? v : { longitude: v })
            }));
        }

        const asc = root.ascendant || planets.ascendant || (planets.data && planets.data.ascendant);
        if (asc && !pList.some(p => p.name === 'Ascendant' || p.name === 'Lagna' || p.name === 'Asc' || p.planetName === 'Ascendant' || p.planetName === 'Lagna' || p.planetName === 'Asc' || p.planetTamil === 'லக்னம்')) {
            const ascSign = typeof asc.sign === 'object' ? asc.sign : { name: asc.sign };
            pList.unshift({
                name: 'Ascendant',
                planetName: 'Ascendant',
                planetTamil: 'லக்னம்',
                signName: ascSign.name || ascSign.tamil,
                signTamil: ascSign.tamil,
                signLord: ascSign.lord,
                signLordTamil: ascSign.lordTamil || translateLordToTamil(ascSign.lord),
                nakshatraName: asc.nakshatra?.name || asc.nakshatra || '-',
                nakshatraTamil: asc.nakshatra?.tamil || asc.nakshatraTamil || (asc.nakshatra ? nakshatraTamilMap[asc.nakshatra] : '-'),
                nakshatraLord: asc.nakshatra?.lord || asc.nakshatraLord || getNakshatraLordHelper(asc.nakshatra?.name || asc.nakshatra),
                nakshatraLordTamil: asc.nakshatra?.lordTamil || translateLordToTamil(asc.nakshatra?.lord || asc.nakshatraLord),
                degreeFormatted: ascSign.degreesInSign !== undefined ? `${Number(ascSign.degreesInSign).toFixed(2)}°` : (asc.longitude !== undefined ? `${(Number(asc.longitude) % 30).toFixed(2)}°` : '-'),
                dignityName: '-',
                dignityTamil: '-',
                avasthaName: '-',
                avasthaTamil: '-',
                stateName: 'Direct',
                stateTamil: 'நேர்கதி'
            });
        }
    }

    if (!pList || pList.length === 0) {
        return (
            <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography color="text.secondary">
                    No Planetary Data Available (தரவு இல்லை)
                </Typography>
            </Box>
        );
    }

    return (
        <Box>
            <TableContainer component={Paper} variant="outlined" sx={{
                mt: 2,
                borderRadius: 2,
                overflow: 'hidden',
                bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : visionPro.paper,
                borderColor: hideHeader ? 'rgba(255, 255, 255, 0.1)' : visionPro.border
            }}>
                <Table size="small">
                    <TableHead sx={{ backgroundColor: hideHeader ? '#D1FAE5' : '#D1FAE5' }}>
                        <TableRow>
                            <TableCell sx={{ color: '#064E3B', fontWeight: 'bold' }}>கிரகம்</TableCell>
                            <TableCell sx={{ color: '#064E3B', fontWeight: 'bold' }}>ராசி</TableCell>
                            <TableCell sx={{ color: '#064E3B', fontWeight: 'bold' }}>ராசி அதிபதி</TableCell>
                            <TableCell sx={{ color: '#064E3B', fontWeight: 'bold' }}>நட்சத்திரம்</TableCell>
                            <TableCell sx={{ color: '#064E3B', fontWeight: 'bold' }}>நட்சத்திர அதிபதி</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {pList.map((p, i) => {
                            const pName = p.name || p.planetName || p.planet;
                            const pTamil = p.planetTamil || p.tamilName || planetFullTamilMap[pName] || pName;
                            
                            const sId = getSignId(p.signId || p.signNumber || p.sign || p.signTamil || p.signName || p.longitude);
                            const sTamil = p.signTamil || (sId ? tamilSigns[sId] : (p.sign || p.signName || '-'));
                            
                            const rawLord = p.signLord || p.lordName || p.lord || (sId ? signLords[sId] : null);
                            const lordTamil = p.signLordTamil || p.lordTamil || translateLordToTamil(rawLord) || (sId ? signLordsTamil[signLords[sId]] : '-');
                            
                            const rawNak = p.nakshatraTamil || p.nakshatra || p.nakshatraName;
                            const nakTamil = nakshatraTamilMap[rawNak] || p.nakshatraTamil || rawNak || '-';
                            
                            const rawNakLord = p.nakshatraLord || p.nakLord || p.starLord || (rawNak ? getNakshatraLordHelper(rawNak) : null);
                            const nakLordTamil = p.nakshatraLordTamil || translateLordToTamil(rawNakLord);

                            return (
                                <TableRow key={i} hover sx={{ '&:nth-of-type(odd)': { bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.02)' : 'rgba(110, 231, 183, 0.03)' } }}>
                                    <TableCell>
                                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                            <span className={`font-bold ${hideHeader ? 'text-green-600' : 'text-gray-800'}`}>{pTamil}</span>
                                            <span className={`text-xs ${hideHeader ? 'text-gray-400' : 'text-gray-500'}`}>{pName}</span>
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                            <span className="font-medium">{sTamil}</span>
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                            <span className="font-bold text-emerald-700" style={{ color: '#047857', fontWeight: 'bold' }}>{lordTamil}</span>
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                            <span className="font-medium">{nakTamil}</span>
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                            <span className="font-bold text-blue-700" style={{ color: '#1D4ED8', fontWeight: 'bold' }}>{nakLordTamil}</span>
                                        </Box>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
};

const planetTamilMap = {
    'Sun': 'சூரியன்', 'Moon': 'சந்திரன்', 'Mars': 'செவ்வாய்', 'Mercury': 'புதன்',
    'Jupiter': 'குரு', 'Venus': 'சுக்கிரன்', 'Saturn': 'சனி', 'Rahu': 'ராகு', 'Ketu': 'கேது',
    'Asc': 'லக்னம்', 'Lagna': 'லக்னம்'
};

const signTamilMap = {
    'aries': 'மேஷம்', 'taurus': 'ரிஷபம்', 'gemini': 'மிதுனம்', 'cancer': 'கடகம்',
    'leo': 'சிம்மம்', 'virgo': 'கன்னி', 'libra': 'துலாம்', 'scorpio': 'விருச்சிகம்',
    'sagittarius': 'தனுசு', 'capricorn': 'மகரம்', 'aquarius': 'கும்பம்', 'pisces': 'மீனம்',
    'Aries': 'மேஷம்', 'Taurus': 'ரிஷபம்', 'Gemini': 'மிதுனம்', 'Cancer': 'கடகம்',
    'Leo': 'சிம்மம்', 'Virgo': 'கன்னி', 'Libra': 'துலாம்', 'Scorpio': 'விருச்சிகம்',
    'Sagittarius': 'தனுசு', 'Capricorn': 'மகரம்', 'Aquarius': 'கும்பம்', 'Pisces': 'மீனம்'
};

// 1.1 Quick Summary Table (Deep Loop Implementation)
const QuickSummaryTable = ({ data, hideHeader = false }) => {
    // Deep Extraction Loop: Search for planets across various structures (formatted, planets map, houses array)
    const extractItems = (input) => {
        if (!input) return [];

        // Potential pools for planetary data
        const searchPool = [input, input.data, input.planets, input.birthChart].filter(Boolean);

        for (const pool of searchPool) {
            const raw = pool.rawplanet || pool.rawplanets || pool.rawPlanets || pool.raw_planets || pool['raw planet'] || pool['raw planets'];

            if (raw) {
                if (Array.isArray(raw)) return raw;
                if (typeof raw === 'object') {
                    // Map keys to 'name' if missing in values
                    return Object.entries(raw).map(([key, val]) => {
                        if (typeof val !== 'object') return { name: key, value: val };
                        return {
                            name: key,
                            ...val,
                            planet: val.planet || val.Planet || val.name || key
                        };
                    });
                }
            }

            // Check direct arrays
            if (pool.Planets && Array.isArray(pool.Planets)) return pool.Planets;
            if (pool.planets && Array.isArray(pool.planets)) return pool.planets;
        }

        // Fallbacks for standard structures
        const chart = input.data || input;
        if (chart.formattedPlanets && chart.formattedPlanets.length > 0) return chart.formattedPlanets;
        if (chart.planets && typeof chart.planets === 'object') {
            return Object.entries(chart.planets).map(([k, v]) => ({ name: k, ...v }));
        }

        return [];
    };

    const planets = extractItems(data);

    if (planets.length === 0) {
        return (
            <Box sx={{ p: 4, textAlign: 'center', bgcolor: visionPro.paper, borderRadius: 2, mt: 2, border: `1px solid ${visionPro.border}` }}>
                <Typography sx={{ color: visionPro.text, fontWeight: 'bold' }}>
                    Fetching planetary details... (தகவல் தேடப்படுகிறது)
                </Typography>
            </Box>
        );
    }

    return (
        <TableContainer component={Paper} elevation={0} sx={{
            mt: 2,
            borderRadius: 2,
            overflow: 'hidden',
            bgcolor: visionPro.paper,
            border: `1px solid ${visionPro.border}`
        }}>
            <Table size="small">
                <TableHead sx={{ bgcolor: visionPro.accent }}>
                    <TableRow>
                        <TableCell sx={{ color: visionPro.text, fontWeight: '900' }}>கிரகம்</TableCell>
                        <TableCell sx={{ color: visionPro.text, fontWeight: 'bold' }}>ராசி</TableCell>
                        <TableCell sx={{ color: visionPro.text, fontWeight: 'bold' }}>நட்சத்திரம்</TableCell>
                        <TableCell sx={{ color: visionPro.primary, fontWeight: 'bold' }}>பாதம்</TableCell>
                        <TableCell sx={{ color: visionPro.primary, fontWeight: 'bold' }}>பாகை</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {planets.map((pRaw, i) => {
                        const p = typeof pRaw === 'string' ? { name: pRaw } : pRaw;
                        const nameKey = p.planetTamil || p.planetName || p.name || p.Planet || p.Graha || p.graha || p.planet;
                        const signKey = p.signTamil || p.signName || p.sign || p.Sign || p.Rasi || p.rasi;

                        return (
                            <TableRow key={i} hover sx={{ '&:nth-of-type(odd)': { bgcolor: 'rgba(5, 150, 105, 0.03)' } }}>
                                <TableCell sx={{ fontWeight: 'bold', color: visionPro.text }}>
                                    {planetTamilMap[nameKey] || nameKey || '-'}
                                </TableCell>
                                <TableCell sx={{ color: visionPro.text }}>
                                    {signTamilMap[signKey] || signKey || '-'}
                                </TableCell>
                                <TableCell sx={{ color: visionPro.textSecondary }}>
                                    {p.nakshatraTamil || p.nakshatraName || p.nakshatra || p.Nakshatra || p.star || '-'}
                                </TableCell>
                                <TableCell>
                                    <Chip
                                        label={p.pada || p.Pada || p.Charan || p.charan || '-'}
                                        size="small"
                                        sx={{ bgcolor: visionPro.primary, color: '#fff', fontWeight: '900' }}
                                    />
                                </TableCell>
                                <TableCell sx={{ color: visionPro.primary, fontWeight: '800' }}>
                                    {p.degreeFormatted || p.degree || p.Ansh || p.ansh || (p.Degree ? Number(p.Degree).toFixed(2) + '°' : '-')}
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );
};

// 2. Panchangam Grid
const PanchangamGrid = ({ panchangam, birthData, hideHeader = false }) => {
    if (!panchangam) return null;

    const items = [
        { label: 'திதி', val: panchangam.tithi?.name || panchangam.tithi, icon: '🌙' },
        { label: 'வாரம்', val: panchangam.vara?.name || panchangam.vara, icon: '📅' },
        { label: 'நட்சத்திரம்', val: panchangam.nakshatra?.name || panchangam.nakshatra, icon: '✨' },
        { label: 'யோகம்', val: panchangam.yoga?.name || panchangam.yoga, icon: '🧘' },
        { label: 'கரணம்', val: panchangam.karana?.name || panchangam.karana, icon: '🦁' },
        { label: 'உதய / அஸ்தமன', val: `${panchangam.sunrise} / ${panchangam.sunset}`, icon: '🌅' },
    ];

    return (
        <Card variant="outlined" sx={{
            mt: 2,
            bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : visionPro.paper,
            borderRadius: 2,
            boxShadow: hideHeader ? 'none' : '0 10px 30px rgba(0,0,0,0.3)',
            borderColor: hideHeader ? 'rgba(255, 255, 255, 0.1)' : visionPro.border,
            color: hideHeader ? 'white' : visionPro.text
        }}>
            <CardContent>
                <Box sx={{
                    display: 'flex',
                    alignItems: 'center',
                    mb: 2,
                    borderBottom: `1px solid ${hideHeader ? 'rgba(255, 255, 255, 0.1)' : 'rgba(16, 185, 129, 0.2)'}`,
                    pb: 1
                }}>
                    <Typography variant="h6" color={hideHeader ? 'secondary' : visionPro.primary} fontWeight="bold">
                        Panchangam Details
                    </Typography>
                    <Typography variant="caption" sx={{ ml: 'auto', color: hideHeader ? '#A0AEC0' : 'gray' }}>
                        {birthData?.date} {birthData?.time}
                    </Typography>
                </Box>

                <Grid container spacing={3}>
                    {items.map((item, i) => (
                        <Grid item xs={6} sm={4} md={2} key={i}>
                            <Paper elevation={0} sx={{
                                p: 2,
                                bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.3)',
                                borderRadius: 2,
                                textAlign: 'center',
                                height: '100%',
                                border: hideHeader ? '1px solid rgba(255, 255, 255, 0.1)' : `1px solid ${visionPro.border}`,
                                color: hideHeader ? 'white' : '#fff'
                            }}>
                                <Typography variant="h5" sx={{ mb: 1 }}>{item.icon}</Typography>
                                <Typography variant="caption" color={hideHeader ? 'textSecondary' : 'textSecondary'} display="block" textTransform="uppercase" fontWeight="bold" fontSize={10}>
                                    {item.label}
                                </Typography>
                                <Typography variant="body2" fontWeight="medium" color={hideHeader ? 'white' : 'textPrimary'}>
                                    {item.val || '-'}
                                </Typography>
                            </Paper>
                        </Grid>
                    ))}
                </Grid>
            </CardContent>
        </Card>
    );
};

// 3. Player Detail Panel (Collapsible)
const PlayerDetailPanel = ({ player, matchChart, initialTab = 0, hideHeader = false }) => {
    const [tabIndex, setTabIndex] = useState(initialTab);
    const dispatch = useDispatch();

    // Redux State
    const playerPredictions = useSelector(state => state.predictions.playerPredictions);
    const pid = player._id || player.id;
    const res = playerPredictions[player?.id] || playerPredictions[player?._id] || playerPredictions[pid];

    // Normalize Data (Handle wrappers)
    const chartData = useMemo(() => player.birthChart?.data || player.birthChart, [player.birthChart]);
    const matchData = useMemo(() => matchChart?.data || matchChart, [matchChart]);

    const currentMatchNakshatra = useMemo(() => {
        if (!matchData) return '';
        const nak = matchData.nakshatra || matchData.moonNakshatra || matchData.ascendant?.nakshatra;
        if (!nak) return '';
        if (typeof nak === 'string') return nak;
        return nak.name || nak.english || nak.tamil || '';
    }, [matchData]);

    const currentMatchRasiLord = useMemo(() => {
        if (!matchData) return '';
        const moonObj = matchData.moonSign || matchData.planets?.Moon;
        if (moonObj?.lord) return moonObj.lord;
        const signName = typeof moonObj === 'string' ? moonObj : (moonObj?.english || moonObj?.name || moonObj?.sign || '');
        const sId = getSignId(signName);
        return sId ? (signLords[sId] || '') : '';
    }, [matchData]);

    const currentMatchNakLord = useMemo(() => {
        if (!currentMatchNakshatra) return '';
        const lord = getNakshatraLordHelper(currentMatchNakshatra);
        return lord && lord !== '-' ? lord : '';
    }, [currentMatchNakshatra]);

    const [bblStats, setBblStats] = useState(null);
    const [bblLoading, setBblLoading] = useState(false);
    const [bblError, setBblError] = useState('');
    const [selectedNakFilter, setSelectedNakFilter] = useState('CURRENT');
    const [selectedRlFilter, setSelectedRlFilter] = useState('ALL');
    const [selectedNlFilter, setSelectedNlFilter] = useState('ALL');
    const [selectedMatchType, setSelectedMatchType] = useState('ALL');

    useEffect(() => {
        setBblStats(null);
        setBblError('');
        setSelectedNakFilter(currentMatchNakshatra ? 'CURRENT' : 'ALL');
        setSelectedRlFilter('ALL');
        setSelectedNlFilter('ALL');
        setSelectedMatchType('ALL');
    }, [player?.name, currentMatchNakshatra]);

    useEffect(() => {
        if (tabIndex !== 3 || !player?.name) return;
        let cancelled = false;
        const fetchBblStats = async () => {
            setBblLoading(true);
            setBblError('');
            try {
                const apiBase = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');
                const authToken = localStorage.getItem('token');
                const res = await axios.get(`${apiBase}/api/players/bbl-stats`, {
                    params: { name: player.name, nakshatra: currentMatchNakshatra, matchType: selectedMatchType },
                    headers: authToken ? { 'x-auth-token': authToken } : {}
                });
                if (!cancelled) {
                    setBblStats(res.data?.data || null);
                }
            } catch (err) {
                if (!cancelled) {
                    setBblError(err.response?.data?.msg || 'Failed to load old stats');
                }
            } finally {
                if (!cancelled) setBblLoading(false);
            }
        };
        fetchBblStats();
        return () => { cancelled = true; };
    }, [tabIndex, player?.name, currentMatchNakshatra, selectedMatchType]);


    // Local Prediction Calculation as fallback
    const batsmanPred = useMemo(() => {
        if (res?.bat) return res.bat;
        if (chartData && matchData) return runPrediction({ ...chartData, role: player.role }, matchData, "BAT");
        return null;
    }, [res, chartData, matchData, player.role]);

    const bowlerPred = useMemo(() => {
        if (res?.bowl) return res.bowl;
        if (chartData && matchData) return runPrediction({ ...chartData, role: player.role }, matchData, "BOWL");
        return null;
    }, [res, chartData, matchData, player.role]);

    return (
        <Box sx={{
            p: 3,
            bgcolor: hideHeader ? 'rgba(0, 0, 0, 0.2)' : 'rgba(10, 10, 26, 0.6)',
            borderTop: hideHeader ? '1px solid rgba(255, 255, 255, 0.05)' : `1px solid ${visionPro.border}`,
            borderRadius: hideHeader ? 0 : '0 0 16px 16px'
        }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box>
                    <Typography variant="h6" color="primary" fontWeight="bold">
                        {player.tamilName || player.name} ({player.englishName || player.name})
                    </Typography>
                    <Typography variant="caption" display="block">
                        Born: {player.birthData?.date || player.dob || '-'} at {player.birthData?.time || player.birthTime || '-'} | Place: {player.birthData?.place || player.birthPlace || '-'}
                    </Typography>
                </Box>
                {/* Prediction Results */}
                {matchData && (
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <PredictionChip score={batsmanPred?.score} type="BAT" report={batsmanPred?.logs} />
                        <PredictionChip score={bowlerPred?.score} type="BOWL" report={bowlerPred?.logs} />
                    </Box>
                )}
            </Box>

            {/* Detailed Stats if Prediction Available */}
            {matchData && (
                <Grid container spacing={2} sx={{ mb: 2 }}>
                    <Grid item xs={12} md={6}>
                        <Paper sx={{
                            p: 2,
                            borderLeft: 5,
                            borderColor: batsmanPred?.verdict === 'EXCELLENT' ? 'success.main' : 'warning.main',
                            bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : 'white',
                            color: hideHeader ? 'white' : 'inherit'
                        }}>
                            <Typography variant="subtitle1" fontWeight="bold">Batting Analysis</Typography>
                            <Typography variant="h5" color={batsmanPred?.verdict === 'EXCELLENT' ? 'success.main' : 'text.primary'}>
                                {batsmanPred?.verdict} ({batsmanPred?.score})
                            </Typography>
                            <Typography variant="body2" color="text.secondary" gutterBottom>{batsmanPred?.message}</Typography>
                            <Divider sx={{ my: 1 }} />
                            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 0.5, fontSize: '0.75rem' }}>Active Rules:</Typography>
                            {batsmanPred?.logs?.length > 0 ? (
                                batsmanPred.logs.map((log, i) => (
                                    <Box key={i} sx={{ mb: 0.5, p: 0.5, bgcolor: 'rgba(76, 175, 80, 0.1)', borderRadius: 1 }}>
                                        <Typography variant="body2" sx={{ color: 'green', fontWeight: 'bold', fontSize: '0.75rem' }}>
                                            ✓ {typeof log === 'object' ? log.en : log}
                                        </Typography>
                                        {typeof log === 'object' && log.ta && (
                                            <Typography variant="caption" display="block" sx={{ color: '#666', fontSize: '0.7rem' }}>
                                                {log.ta}
                                            </Typography>
                                        )}
                                    </Box>
                                ))
                            ) : (
                                <Typography variant="caption" display="block" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                                    No batting rules triggered for this match.
                                </Typography>
                            )}
                        </Paper>
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Paper sx={{
                            p: 2,
                            borderLeft: 5,
                            borderColor: bowlerPred?.verdict === 'EXCELLENT' ? 'success.main' : 'warning.main',
                            bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : 'white',
                            color: hideHeader ? 'white' : 'inherit'
                        }}>
                            <Typography variant="subtitle1" fontWeight="bold">Bowling Analysis</Typography>
                            <Typography variant="h5" color={bowlerPred?.verdict === 'EXCELLENT' ? 'success.main' : 'text.primary'}>
                                {bowlerPred?.verdict} ({bowlerPred?.score})
                            </Typography>
                            <Typography variant="body2" color="text.secondary" gutterBottom>{bowlerPred?.message}</Typography>
                            <Divider sx={{ my: 1 }} />
                            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 0.5, fontSize: '0.75rem' }}>Active Rules:</Typography>
                            {bowlerPred?.logs?.length > 0 ? (
                                bowlerPred.logs.map((log, i) => (
                                    <Box key={i} sx={{ mb: 0.5, p: 0.5, bgcolor: 'rgba(76, 175, 80, 0.1)', borderRadius: 1 }}>
                                        <Typography variant="body2" sx={{ color: 'green', fontWeight: 'bold', fontSize: '0.75rem' }}>
                                            ✓ {typeof log === 'object' ? log.en : log}
                                        </Typography>
                                        {typeof log === 'object' && log.ta && (
                                            <Typography variant="caption" display="block" sx={{ color: '#666', fontSize: '0.7rem' }}>
                                                {log.ta}
                                            </Typography>
                                        )}
                                    </Box>
                                ))
                            ) : (
                                <Typography variant="caption" display="block" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                                    No bowling rules triggered for this match.
                                </Typography>
                            )}
                        </Paper>
                    </Grid>
                </Grid>
            )}

            <Divider sx={{ mb: 2 }} />

            <Tabs value={tabIndex} onChange={(e, v) => setTabIndex(v)}
                sx={{
                    mb: 2,
                    borderBottom: `1px solid ${hideHeader ? 'rgba(255, 255, 255, 0.1)' : 'rgba(16, 185, 129, 0.2)'}`,
                    "& .MuiTab-root": { color: hideHeader ? '#A0AEC0' : '#A0AEC0', fontWeight: 'bold' },
                    "& .Mui-selected": { color: `${hideHeader ? '#fff' : visionPro.primary} !important` },
                    "& .MuiTabs-indicator": { bgcolor: hideHeader ? visionPro.primary : visionPro.primary }
                }}>
                <Tab label="Rasi Chart" />
                <Tab label="கிரக நிலைகள்" />
                <Tab label="Panchangam" />
                <Tab label="📊 Old Stats" />
            </Tabs>

            {/* Debug JSON Toggle */}
            <Box sx={{ mt: 2, mb: 1 }}>
                <Button
                    size="small"
                    onClick={() => {
                        console.log(`=== PLAYER JSON (${player.name}) ===`, chartData);
                        console.log(`=== MATCH JSON ===`, matchData);
                        const el = document.getElementById(`debug-${player.id || player._id}`);
                        if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
                    }}
                    sx={{ fontSize: '0.7rem', color: '#666' }}
                >
                    🔍 Debug JSON
                </Button>
                <Box id={`debug-${player.id || player._id}`} sx={{ display: 'none', p: 1, bgcolor: '#111', color: '#0f0', fontSize: 10, overflow: 'auto', maxHeight: 400, borderRadius: 1 }}>
                    <Typography variant="body2" sx={{ color: '#0f0', mb: 1, fontWeight: 'bold' }}>--- RULE DIAGNOSTICS ---</Typography>

                    <RuleChecklist logs={batsmanPred?.logs} role="BATTING" />
                    <RuleChecklist logs={bowlerPred?.logs} role="BOWLING" />

                    <Typography variant="body2" sx={{ color: '#0f0', mb: 1, fontWeight: 'bold' }}>--- RAW DATA ---</Typography>
                    <pre>
                        {JSON.stringify({
                            playerChart: chartData,
                            matchChart: matchData,
                            batPrediction: batsmanPred,
                            bowlPrediction: bowlerPred
                        }, null, 2)}
                    </pre>
                </Box>
            </Box>

            {tabIndex === 0 && (
                <Grid container spacing={2} justifyContent="center">
                    <Grid item xs={12} md={10} lg={9}>
                        {/* Rasi & Navamsa Charts Side-by-Side */}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 3 }}>
                            <Box sx={{ textAlign: 'center' }}>
                                <Typography variant="caption" fontWeight="900" sx={{ color: '#E65100', display: 'block', mb: 0.5 }}>
                                    ராசி கட்டம் (RASI)
                                </Typography>
                                <RasiChart data={chartData} chartType="rasi" />
                            </Box>
                            <Box sx={{ textAlign: 'center' }}>
                                <Typography variant="caption" fontWeight="900" sx={{ color: '#6D28D9', display: 'block', mb: 0.5 }}>
                                    நவாம்ச கட்டம் (NAVAMSA)
                                </Typography>
                                <RasiChart data={chartData} chartType="navamsa" />
                            </Box>
                        </Box>
                        {/* Summary Table */}
                        <Box sx={{ mt: 3 }}>
                            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '12px', border: '1px solid rgba(255, 111, 0, 0.2)' }}>
                                <Table size="small">
                                    <TableHead sx={{ bgcolor: 'rgba(255, 193, 7, 0.15)' }}>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00' }}>விபரம்</TableCell>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00' }}>இராசி/நட்சத்திரம்</TableCell>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00' }}>அதிபதி</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {(() => {
                                            const summary = [];
                                            // 1. Lagna
                                            const asc = chartData?.ascendant || {};
                                            let ascSignTamil = asc.sign?.tamil || asc.tamil;
                                            if (!ascSignTamil) {
                                                const ascSignName = asc.sign?.name || asc.name || (typeof asc.sign === 'string' ? asc.sign : null);
                                                const sId = ascSignName ? getSignId(ascSignName) : (typeof asc.longitude === 'number' ? getSignId(asc.longitude) : (typeof asc === 'number' ? getSignId(asc) : null));
                                                if (sId) ascSignTamil = tamilSigns[sId];
                                            }
                                            ascSignTamil = ascSignTamil || "-";
                                            const ascLord = asc.sign?.lordTamil || asc.sign?.lord || asc.lordTamil || asc.lord || (ascSignTamil !== "-" && getSignId(ascSignTamil) ? signLordsTamil[signLords[getSignId(ascSignTamil)]] : "-") || "-";
                                            summary.push({ label: "லக்னம்", sign: ascSignTamil, lord: ascLord });

                                            // 2. Moon
                                            const moonPlanet = chartData?.planets?.Moon || (Array.isArray(chartData?.planets) ? chartData.planets.find(p => (p.name || p.planetName) === 'Moon') : null) || (Array.isArray(chartData?.formattedPlanets) ? chartData.formattedPlanets.find(p => (p.name || p.planetName) === 'Moon') : null);
                                            const moonObj = chartData?.moonSign || {};
                                            let moonSignTamil = moonObj.tamil || moonPlanet?.signTamil;
                                            if (!moonSignTamil) {
                                                const mName = moonObj.name || moonPlanet?.sign || (typeof moonObj === 'string' ? moonObj : null);
                                                const sId = mName ? getSignId(mName) : (typeof moonPlanet?.longitude === 'number' ? getSignId(moonPlanet.longitude) : null);
                                                if (sId) moonSignTamil = tamilSigns[sId];
                                            }
                                            moonSignTamil = moonSignTamil || "-";
                                            const moonLord = moonObj.lordTamil || moonObj.lord || moonPlanet?.signLordTamil || moonPlanet?.signLord || (moonSignTamil !== "-" && getSignId(moonSignTamil) ? signLordsTamil[signLords[getSignId(moonSignTamil)]] : "-") || "-";
                                            summary.push({ label: "சந்திரன்", sign: moonSignTamil, lord: moonLord });

                                            // 3. Nakshatra
                                            const nakObj = chartData?.nakshatra || chartData?.moonNakshatra || {};
                                            const rawNak = typeof nakObj === 'string' ? nakObj : (nakObj.name || nakObj.tamil || moonPlanet?.nakshatraTamil || moonPlanet?.nakshatra);
                                            const nakTamil = nakshatraTamilMap[rawNak] || rawNak || "-";
                                            let nakLord = nakObj.lordTamil || nakObj.lord || moonPlanet?.nakshatraLordTamil || moonPlanet?.nakshatraLord || "-";
                                            const tamilLords = { 'Ketu': 'கேது', 'Venus': 'சுக்கிரன்', 'Sun': 'சூரியன்', 'Moon': 'சந்திரன்', 'Mars': 'செவ்வாய்', 'Rahu': 'ராகு', 'Jupiter': 'குரு', 'Saturn': 'சனி', 'Mercury': 'புதன்' };
                                            if (tamilLords[nakLord]) nakLord = tamilLords[nakLord];
                                            summary.push({ label: "நட்சத்திரம்", sign: nakTamil, lord: nakLord });

                                            return summary.map((row, index) => (
                                                <TableRow key={index}>
                                                    <TableCell sx={{ fontWeight: 'bold', color: visionPro.primary }}>{row.label}</TableCell>
                                                    <TableCell sx={{ color: '#000' }}>{row.sign}</TableCell>
                                                    <TableCell sx={{ color: '#000' }}>{row.lord}</TableCell>
                                                </TableRow>
                                            ));
                                        })()}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>

                        {/* PLANETARY DETAILS LIST (Dignity Colors) */}
                        <Box sx={{ mt: 3 }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1, color: '#FF6F00' }}>
                                கிரக விவரங்கள்
                            </Typography>
                            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '12px', border: '1px solid rgba(255, 111, 0, 0.2)' }}>
                                <Table size="small">
                                    <TableHead sx={{ bgcolor: 'rgba(255, 193, 7, 0.15)' }}>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00', fontSize: '0.75rem' }}>கிரகம்</TableCell>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00', fontSize: '0.75rem' }}>ராசி</TableCell>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00', fontSize: '0.75rem' }}>நட்சத்திரம்</TableCell>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00', fontSize: '0.75rem' }}>நட்சத்திர அதிபதி</TableCell>
                                            <TableCell sx={{ fontWeight: 'bold', color: '#FF6F00', fontSize: '0.75rem' }}>அந்தஸ்து</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {(() => {
                                            let pList = [];
                                            if (Array.isArray(chartData?.formattedPlanets) && chartData.formattedPlanets.length > 0) {
                                                pList = chartData.formattedPlanets;
                                            } else if (Array.isArray(chartData?.planets) && chartData.planets.length > 0) {
                                                pList = chartData.planets;
                                            } else if (chartData?.planets && typeof chartData.planets === 'object') {
                                                pList = Object.entries(chartData.planets).map(([k, v]) => ({
                                                    name: k,
                                                    ...(typeof v === 'object' ? v : { longitude: v })
                                                }));
                                            }

                                            if (pList.length === 0) {
                                                return (
                                                    <TableRow><TableCell colSpan={5} align="center">No details available</TableCell></TableRow>
                                                );
                                            }

                                            const tamilPlanetNames = {
                                                Sun: 'சூரியன்', Moon: 'சந்திரன்', Mars: 'செவ்வாய்', Mercury: 'புதன்',
                                                Jupiter: 'குரு', Venus: 'சுக்கிரன்', Saturn: 'சனி', Rahu: 'ராகு', Ketu: 'கேது'
                                            };

                                            return pList.map((p, i) => {
                                                const name = p.name || p.planetName || p.planet;
                                                if (!name) return null;
                                                const displayName = p.tamilName || p.planetTamil || tamilPlanetNames[name] || name;
                                                const signDisplay = p.signTamil || (p.sign ? (tamilSigns[getSignId(p.sign)] || p.sign) : (typeof p.longitude === 'number' ? tamilSigns[getSignId(p.longitude)] : '-'));
                                                const rawNak = p.nakshatraTamil || p.nakshatra;
                                                const nakDisplay = nakshatraTamilMap[rawNak] || rawNak || '-';
                                                const nakLordDisplay = p.nakshatraLordTamil || p.nakshatraLord || '-';

                                                // Dignity Color Logic
                                                const dignity = p.dignityTamil || p.dignityName || p.dignity || '-';
                                                let dColor = 'text.primary';
                                                const dLower = String(dignity).toLowerCase();
                                                if (['exalted', 'uchcham', 'உச்சம்'].some(v => dLower.includes(v))) dColor = '#059669'; // Green
                                                else if (['own', 'atchi', 'ஆட்சி', 'moolatrikona'].some(v => dLower.includes(v))) dColor = '#d97706'; // Orange
                                                else if (['debilitated', 'neecham', 'நீசம்'].some(v => dLower.includes(v))) dColor = '#dc2626'; // Red
                                                else if (['friendly', 'natpu', 'நட்பு'].some(v => dLower.includes(v))) dColor = '#2563eb'; // Blue

                                                return (
                                                    <TableRow key={i} hover sx={{ '& td': { fontSize: '0.75rem', py: 0.8 } }}>
                                                        <TableCell sx={{ fontWeight: 'bold' }}>{displayName}</TableCell>
                                                        <TableCell>{signDisplay}</TableCell>
                                                        <TableCell>{nakDisplay}</TableCell>
                                                        <TableCell>{nakLordDisplay}</TableCell>
                                                        <TableCell sx={{ color: dColor, fontWeight: 'bold' }}>{dignity}</TableCell>
                                                    </TableRow>
                                                );
                                            });
                                        })()}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    </Grid>
                </Grid>
            )}

            {tabIndex === 1 && <QuickSummaryTable data={chartData || player.birthChart} hideHeader={hideHeader} />}
            {tabIndex === 2 && <PanchangamGrid panchangam={chartData?.panchangam || player.birthChart?.panchangam} birthData={player.birthData} hideHeader={hideHeader} />}
            {tabIndex === 3 && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {bblLoading ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4, gap: 1.5 }}>
                            <CircularProgress size={22} />
                            <Typography variant="body2" color="text.secondary">Loading BBL Nakshatra Stats...</Typography>
                        </Box>
                    ) : bblError ? (
                        <Alert severity="error">{bblError}</Alert>
                    ) : !bblStats || bblStats.overall?.matches === 0 ? (
                        <Alert severity="info">
                            "{player.name}"-க்கு BBL historical CSV-ல் பழைய போட்டிகள் எதுவும் இல்லை.
                        </Alert>
                    ) : (
                        <>
                            {/* Overall + Current Match Nakshatra Summary Cards */}
                            <Grid container spacing={1.5}>
                                <Grid item xs={12} md={currentMatchNakshatra ? 6 : 12}>
                                    <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, border: '1px solid #E2E8F0', bgcolor: '#F8FAFC' }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5, mb: 0.5 }}>
                                            <Typography variant="caption" fontWeight="bold" color="text.secondary">
                                                🏏 CAREER STATS ({bblStats.matchedPlayerNames?.join(', ')})
                                            </Typography>
                                            {Array.isArray(bblStats.availableFormats) && bblStats.availableFormats.length > 1 && (
                                                <Box sx={{ display: 'flex', gap: 0.4, flexWrap: 'wrap' }}>
                                                    {['ALL', ...bblStats.availableFormats].map(fmt => (
                                                        <Chip
                                                            key={fmt}
                                                            size="small"
                                                            label={fmt}
                                                            onClick={() => setSelectedMatchType(fmt)}
                                                            sx={{
                                                                height: 18,
                                                                fontSize: '0.62rem',
                                                                fontWeight: 'bold',
                                                                cursor: 'pointer',
                                                                bgcolor: selectedMatchType === fmt ? '#1E293B' : '#E2E8F0',
                                                                color: selectedMatchType === fmt ? '#fff' : '#334155'
                                                            }}
                                                        />
                                                    ))}
                                                </Box>
                                            )}
                                        </Box>
                                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                                            <Typography variant="body2"><b>Matches:</b> {bblStats.overall.matches}</Typography>
                                            <Typography variant="body2"><b>Runs:</b> {bblStats.overall.runs}</Typography>
                                            <Typography variant="body2"><b>Avg:</b> {bblStats.overall.average}</Typography>
                                            <Typography variant="body2"><b>SR:</b> {bblStats.overall.strikeRate}</Typography>
                                            <Typography variant="body2"><b>Best:</b> {bblStats.overall.highestRuns}</Typography>
                                            <Typography variant="body2"><b>Wkts:</b> {bblStats.overall.wickets}</Typography>
                                        </Box>
                                    </Paper>
                                </Grid>

                                {currentMatchNakshatra && bblStats.currentNakshatraStats && (
                                    <Grid item xs={12} md={6}>
                                        <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, border: '1.5px solid #10B981', bgcolor: '#ECFDF5' }}>
                                            <Typography variant="caption" fontWeight="bold" sx={{ color: '#047857', display: 'block', mb: 0.5 }}>
                                                🎯 TODAY&apos;S MATCH NAKSHATRA: {nakshatraTamilMap[currentMatchNakshatra] || currentMatchNakshatra}
                                            </Typography>
                                            {bblStats.currentNakshatraStats.matches > 0 ? (
                                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, color: '#065F46' }}>
                                                    <Typography variant="body2"><b>Matches:</b> {bblStats.currentNakshatraStats.matches}</Typography>
                                                    <Typography variant="body2"><b>Runs:</b> {bblStats.currentNakshatraStats.runs}</Typography>
                                                    <Typography variant="body2"><b>Avg:</b> {bblStats.currentNakshatraStats.average}</Typography>
                                                    <Typography variant="body2"><b>SR:</b> {bblStats.currentNakshatraStats.strikeRate}</Typography>
                                                    <Typography variant="body2"><b>Best:</b> {bblStats.currentNakshatraStats.highestRuns}</Typography>
                                                    <Typography variant="body2"><b>Wkts:</b> {bblStats.currentNakshatraStats.wickets}</Typography>
                                                </Box>
                                            ) : (
                                                <Typography variant="body2" sx={{ color: '#065F46' }}>
                                                    {nakshatraTamilMap[currentMatchNakshatra] || currentMatchNakshatra} நட்சத்திரத்தில் இதுவரை BBL போட்டி இல்லை.
                                                </Typography>
                                            )}
                                        </Paper>
                                    </Grid>
                                )}
                            </Grid>

                            {/* Nakshatra-wise Breakdown Table */}
                            <Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                                    <Typography variant="subtitle2" fontWeight="bold">
                                        🌙 நட்சத்திரம் வாரியான செயல்பாடு (Click Nakshatra to Filter)
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 0.8 }}>
                                        {currentMatchNakshatra && (
                                            <Button
                                                size="small"
                                                variant={selectedNakFilter === 'CURRENT' ? 'contained' : 'outlined'}
                                                onClick={() => setSelectedNakFilter('CURRENT')}
                                                sx={{ fontSize: '0.7rem', py: 0.2, textTransform: 'none', bgcolor: selectedNakFilter === 'CURRENT' ? '#059669' : undefined }}
                                            >
                                                🎯 {nakshatraTamilMap[currentMatchNakshatra] || currentMatchNakshatra} Only
                                            </Button>
                                        )}
                                        <Button
                                            size="small"
                                            variant={selectedNakFilter === 'ALL' ? 'contained' : 'outlined'}
                                            onClick={() => setSelectedNakFilter('ALL')}
                                            sx={{ fontSize: '0.7rem', py: 0.2, textTransform: 'none' }}
                                        >
                                            All ({bblStats.overall.matches})
                                        </Button>
                                    </Box>
                                </Box>
                                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: 2, maxHeight: 240, overflowY: 'auto', overflowX: 'auto' }}>
                                    <Table size="small" stickyHeader>
                                        <TableHead>
                                            <TableRow>
                                                <TableCell sx={{ fontWeight: 'bold', bgcolor: '#1E293B', color: '#fff' }}>நட்சத்திரம்</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#1E293B', color: '#fff' }}>M</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#1E293B', color: '#fff' }}>Runs</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#1E293B', color: '#fff' }}>Avg</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#1E293B', color: '#fff' }}>SR</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#1E293B', color: '#fff' }}>Best</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#1E293B', color: '#fff' }}>Wkts</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {bblStats.byNakshatra.map((n) => {
                                                const isActive = selectedNakFilter === n.nakshatra || (selectedNakFilter === 'CURRENT' && n.isCurrentMatchNakshatra);
                                                const rlShorts = [...new Set((n.moonSigns || []).map(s => {
                                                    const lord = signLords[getSignId(s)];
                                                    return planetShortTamilMap[lord] || signLordsTamil[lord] || lord;
                                                }).filter(Boolean))];
                                                const nlEng = getNakshatraLordHelper(n.nakshatra);
                                                const nlShort = planetShortTamilMap[nlEng] || signLordsTamil[nlEng] || nlEng;
                                                const rlNlLabel = rlShorts.length > 0 && nlShort ? `${rlShorts.join(',')}/${nlShort}` : (nlShort || '');
                                                return (
                                                    <TableRow
                                                        key={n.nakshatra}
                                                        hover
                                                        onClick={() => setSelectedNakFilter(n.nakshatra)}
                                                        sx={{
                                                            cursor: 'pointer',
                                                            bgcolor: isActive ? '#DCFCE7' : n.isCurrentMatchNakshatra ? '#ECFDF5' : 'inherit'
                                                        }}
                                                    >
                                                        <TableCell sx={{ fontWeight: n.isCurrentMatchNakshatra ? 'bold' : 600 }}>
                                                            {n.isCurrentMatchNakshatra ? '🎯 ' : ''}{nakshatraTamilMap[n.nakshatra] || n.nakshatra}
                                                            {rlNlLabel && (
                                                                <span style={{ marginLeft: 6, fontSize: '0.72rem', color: '#475569', fontWeight: 700 }}>
                                                                    ({rlNlLabel})
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell align="center">{n.matches}</TableCell>
                                                        <TableCell align="center" sx={{ fontWeight: 'bold', color: '#059669' }}>{n.runs}</TableCell>
                                                        <TableCell align="center">{n.average}</TableCell>
                                                        <TableCell align="center">{n.strikeRate}</TableCell>
                                                        <TableCell align="center">{n.highestRuns}</TableCell>
                                                        <TableCell align="center" sx={{ fontWeight: 'bold', color: '#7C3AED' }}>{n.wickets}</TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </Box>

                            {/* Match-by-Match History Table */}
                            {(() => {
                                const filteredMatches = bblStats.matches.filter(m => {
                                    const mRlEng = signLords[getSignId(m.moonSign)] || '';
                                    const mNlEng = getNakshatraLordHelper(m.moonNakshatra) || '';
                                    if (selectedRlFilter !== 'ALL' && mRlEng !== selectedRlFilter) return false;
                                    if (selectedNlFilter !== 'ALL' && mNlEng !== selectedNlFilter) return false;
                                    if (selectedNakFilter === 'CURRENT') return m.isCurrentMatchNakshatra;
                                    if (selectedNakFilter !== 'ALL') return m.moonNakshatra === selectedNakFilter;
                                    return true;
                                });
                                const fRuns = filteredMatches.reduce((a, m) => a + m.runs, 0);
                                const fBalls = filteredMatches.reduce((a, m) => a + m.balls, 0);
                                const fWkts = filteredMatches.reduce((a, m) => a + m.wickets, 0);
                                const fSr = fBalls > 0 ? ((fRuns / fBalls) * 100).toFixed(1) : '0.0';
                                const todayRlShort = planetShortTamilMap[currentMatchRasiLord] || signLordsTamil[currentMatchRasiLord] || currentMatchRasiLord;
                                const todayNlShort = planetShortTamilMap[currentMatchNakLord] || signLordsTamil[currentMatchNakLord] || currentMatchNakLord;
                                const isTodayRlNlActive = Boolean(
                                    currentMatchRasiLord && currentMatchNakLord &&
                                    selectedNakFilter === 'ALL' &&
                                    selectedRlFilter === currentMatchRasiLord &&
                                    selectedNlFilter === currentMatchNakLord
                                );

                                return (
                            <Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                        <Typography variant="subtitle2" fontWeight="bold">
                                            📋 போட்டி வாரியான விவரம்
                                        </Typography>
                                        <Chip
                                            size="small"
                                            label={`${filteredMatches.length}M • ${fRuns}R (SR ${fSr}) • ${fWkts}W`}
                                            sx={{ height: 20, fontSize: '0.68rem', fontWeight: 'bold', bgcolor: '#E0F2FE', color: '#0369A1' }}
                                        />
                                    </Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, flexWrap: 'wrap' }}>
                                        {currentMatchRasiLord && currentMatchNakLord && (
                                            <Button
                                                size="small"
                                                variant={isTodayRlNlActive ? 'contained' : 'outlined'}
                                                onClick={() => {
                                                    setSelectedNakFilter('ALL');
                                                    setSelectedRlFilter(currentMatchRasiLord);
                                                    setSelectedNlFilter(currentMatchNakLord);
                                                }}
                                                sx={{
                                                    fontSize: '0.7rem',
                                                    py: 0.25,
                                                    textTransform: 'none',
                                                    fontWeight: 'bold',
                                                    bgcolor: isTodayRlNlActive ? '#7C3AED' : 'transparent',
                                                    borderColor: '#7C3AED',
                                                    color: isTodayRlNlActive ? '#fff' : '#7C3AED'
                                                }}
                                            >
                                                🎯 {todayRlShort}/{todayNlShort}
                                            </Button>
                                        )}
                                        <Select
                                            size="small"
                                            value={selectedRlFilter}
                                            onChange={(e) => { setSelectedNakFilter('ALL'); setSelectedRlFilter(e.target.value); }}
                                            MenuProps={{ sx: { zIndex: 10000 } }}
                                            sx={{ fontSize: '0.72rem', height: 26, bgcolor: '#fff' }}
                                        >
                                            <MenuItem value="ALL" sx={{ fontSize: '0.75rem' }}>RL: All</MenuItem>
                                            {['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].map(pl => (
                                                <MenuItem key={pl} value={pl} sx={{ fontSize: '0.75rem' }}>
                                                    RL: {planetShortTamilMap[pl] || signLordsTamil[pl] || pl}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                        <Select
                                            size="small"
                                            value={selectedNlFilter}
                                            onChange={(e) => { setSelectedNakFilter('ALL'); setSelectedNlFilter(e.target.value); }}
                                            MenuProps={{ sx: { zIndex: 10000 } }}
                                            sx={{ fontSize: '0.72rem', height: 26, bgcolor: '#fff' }}
                                        >
                                            <MenuItem value="ALL" sx={{ fontSize: '0.75rem' }}>NL: All</MenuItem>
                                            {['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'].map(pl => (
                                                <MenuItem key={pl} value={pl} sx={{ fontSize: '0.75rem' }}>
                                                    NL: {planetShortTamilMap[pl] || signLordsTamil[pl] || pl}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                        {(selectedNakFilter !== 'ALL' || selectedRlFilter !== 'ALL' || selectedNlFilter !== 'ALL') && (
                                            <Button
                                                size="small"
                                                variant="text"
                                                onClick={() => {
                                                    setSelectedNakFilter('ALL');
                                                    setSelectedRlFilter('ALL');
                                                    setSelectedNlFilter('ALL');
                                                }}
                                                sx={{ fontSize: '0.7rem', minWidth: 0, px: 0.8, py: 0.2, textTransform: 'none' }}
                                            >
                                                Reset
                                            </Button>
                                        )}
                                    </Box>
                                </Box>
                                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: 2, maxHeight: 280, overflowY: 'auto', overflowX: 'auto' }}>
                                    <Table size="small" stickyHeader>
                                        <TableHead>
                                            <TableRow>
                                                <TableCell sx={{ fontWeight: 'bold', bgcolor: '#F1F5F9', color: '#1E293B' }}>Date</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold', bgcolor: '#F1F5F9', color: '#1E293B' }}>Opponent</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold', bgcolor: '#F1F5F9', color: '#1E293B' }}>Venue</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold', bgcolor: '#F1F5F9', color: '#1E293B' }}>நட்சத்திரம்</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#F1F5F9', color: '#1E293B' }}>Runs (Balls)</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: '#F1F5F9', color: '#1E293B' }}>Wkts</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {filteredMatches.map((m, idx) => {
                                                    const mRlEng = signLords[getSignId(m.moonSign)];
                                                    const mNlEng = getNakshatraLordHelper(m.moonNakshatra);
                                                    const mRlShort = planetShortTamilMap[mRlEng] || signLordsTamil[mRlEng] || mRlEng;
                                                    const mNlShort = planetShortTamilMap[mNlEng] || signLordsTamil[mNlEng] || mNlEng;
                                                    return (
                                                    <TableRow key={`${m.matchId}-${idx}`} sx={{ bgcolor: m.isCurrentMatchNakshatra ? '#F0FDF4' : 'inherit' }}>
                                                        <TableCell sx={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>{m.date}</TableCell>
                                                        <TableCell sx={{ fontSize: '0.75rem' }}>{m.opponent}</TableCell>
                                                        <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>{m.venue}</TableCell>
                                                        <TableCell sx={{ fontSize: '0.75rem', fontWeight: m.isCurrentMatchNakshatra ? 'bold' : 500 }}>
                                                            {m.isCurrentMatchNakshatra ? '🎯 ' : ''}{nakshatraTamilMap[m.moonNakshatra] || m.moonNakshatra}
                                                            {mRlShort && mNlShort && (
                                                                <span style={{ marginLeft: 5, fontSize: '0.7rem', color: '#475569', fontWeight: 700 }}>
                                                                    ({mRlShort}/{mNlShort})
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell align="center" sx={{ fontWeight: 'bold', color: m.runs >= 30 ? '#059669' : 'inherit' }}>
                                                            {m.runs} ({m.balls})
                                                        </TableCell>
                                                        <TableCell align="center" sx={{ fontWeight: 'bold', color: m.wickets >= 2 ? '#7C3AED' : 'inherit' }}>
                                                            {m.wickets}
                                                        </TableCell>
                                                    </TableRow>
                                                    );
                                                })}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </Box>
                                );
                            })()}
                        </>
                    )}
                </Box>
            )}
        </Box>
    );
};

const PlayerRow = ({ player, matchChart, isSelected, onSelect, onEdit, onViewChart, hideHeader = false }) => {


    // Summary info for the row
    const chart = player.birthChart?.data || player.birthChart;
    const rasi = chart?.moonSign?.english || chart?.planets?.Moon?.sign || '-';
    // Use first letter of name for Avatar
    const avatarLetter = player.name ? player.name.charAt(0).toUpperCase() : '?';

    const playerPredictions = useSelector(state => state.predictions.playerPredictions);
    const pid = player.id || player._id;
    const res = playerPredictions[player.id] || playerPredictions[player._id] || playerPredictions[pid];

    const batResult = res?.bat || (matchChart && chart ? runPrediction({ ...chart, role: player.role }, matchChart.data || matchChart, "BAT") : null);
    const bowlResult = res?.bowl || (matchChart && chart ? runPrediction({ ...chart, role: player.role }, matchChart.data || matchChart, "BOWL") : null);

    const isSpecialPlayer = batResult?.isSpecial || bowlResult?.isSpecial;

    return (
        <>
            <TableRow
                sx={{
                    '& > *': { borderBottom: hideHeader ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid rgba(16, 185, 129, 0.05)' },
                    cursor: 'pointer',
                    bgcolor: isSelected
                        ? (hideHeader ? 'rgba(16, 185, 129, 0.1)' : 'rgba(16, 185, 129, 0.1)')
                        : 'inherit',
                    '&:hover': {
                        bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05) !important' : 'rgba(110, 231, 183, 0.05) !important'
                    }
                }}
                hover
                onClick={(e) => {
                    e.stopPropagation();
                    onSelect(player.id);
                }}
            >
                <TableCell padding="checkbox">
                    <Checkbox
                        color="primary"
                        checked={isSelected}
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelect(player.id);
                        }}
                    />
                </TableCell>
                <TableCell width="20" />
                <TableCell component="th" scope="row">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar
                            src={player.profile}
                            alt={player.name}
                            sx={{
                                width: 44,
                                height: 44,
                                bgcolor: hideHeader ? visionPro.primary : '#10B981',
                                border: hideHeader ? 'none' : '2px solid rgba(110, 231, 183, 0.2)',
                                fontSize: '1.2rem'
                            }}
                        >
                            {avatarLetter}
                        </Avatar>
                        <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                                    {player.name} {getFlag(player)}
                                    {isSpecialPlayer && (
                                        <Chip
                                            label="SPECIAL"
                                            size="small"
                                            color="secondary"
                                            sx={{ ml: 1, height: 20, fontSize: '0.65rem', fontWeight: 'bold' }}
                                        />
                                    )}
                                </Typography>
                                <IconButton
                                    size="small"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onEdit(player);
                                    }}
                                    sx={{ p: 0.5 }}
                                >
                                    <span style={{ fontSize: '1rem' }}>✏️</span>
                                </IconButton>
                            </Box>
                            {/* ID Removed */}

                        </Box>
                    </Box>
                </TableCell>
                <TableCell>
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <LocationOnIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                            <Typography variant="body2">{player.birthPlace || 'Unknown'}</Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ ml: 2.3 }}>
                            {player.dob} {player.birthTime ? `| ${player.birthTime}` : ''}
                        </Typography>
                    </Box>
                </TableCell>
                <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PublicIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography variant="body2">{player.timezone || '-'}</Typography>
                    </Box>
                </TableCell>

                <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {/* 3 Icons for Chart, Planets, Panchangam */}
                        <Button
                            variant="outlined"
                            size="small"
                            onClick={(e) => { e.stopPropagation(); onViewChart(player, 0); }}
                            sx={{
                                color: '#FF6F00',
                                borderColor: '#FF6F00',
                                fontWeight: 'bold',
                                fontSize: '0.7rem',
                                padding: '2px 8px',
                                minWidth: 'auto',
                                textTransform: 'none',
                                '&:hover': { bgcolor: 'rgba(255, 111, 0, 0.1)', borderColor: '#FF6F00' }
                            }}
                        >
                            Rasi Details
                        </Button>
                        <Button
                            variant="outlined"
                            size="small"
                            onClick={(e) => { e.stopPropagation(); onViewChart(player, 3); }}
                            sx={{
                                color: '#4338CA',
                                borderColor: '#A5B4FC',
                                fontWeight: 'bold',
                                fontSize: '0.7rem',
                                padding: '2px 8px',
                                minWidth: 'auto',
                                textTransform: 'none',
                                '&:hover': { bgcolor: 'rgba(67, 56, 202, 0.08)', borderColor: '#4338CA' }
                            }}
                        >
                            📊 Old Stats
                        </Button>

                        {matchChart && isSelected && (
                            <Box sx={{ display: 'flex', gap: 1, ml: 2 }}>
                                <PredictionChip type="Bat" score={batResult?.score} report={batResult?.report} />
                                <PredictionChip type="Bowl" score={bowlResult?.score} report={bowlResult?.report} />
                            </Box>
                        )}
                    </Box>
                </TableCell>
            </TableRow>

        </>
    );
};

const ChartPopup = ({ open, onClose, player, matchChart, initialTab = 0, hideHeader = false }) => {
    // Local state for fetched chart data
    const [fetchedChart, setFetchedChart] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open && player) {
            setFetchedChart(null);

            // Parse Date of Birth
            let rawDob = player.birthData?.date || player.dob || '';
            let rawTime = player.birthData?.time || player.birthTime || '12:00';

            let year, month, day;
            if (rawDob) {
                if (typeof rawDob === 'string' && rawDob.includes('-')) {
                    const parts = rawDob.split('T')[0].split('-');
                    if (parts.length === 3) {
                        if (parts[0].length === 4) {
                            year = parts[0]; month = parts[1]; day = parts[2];
                        } else if (parts[2].length === 4) {
                            year = parts[2]; month = parts[1]; day = parts[0];
                        }
                    }
                }
                if (!year) {
                    const d = new Date(rawDob);
                    if (!isNaN(d.getTime())) {
                        year = String(d.getFullYear());
                        month = String(d.getMonth() + 1);
                        day = String(d.getDate());
                    }
                }
            }

            let hour = '12', minute = '00';
            if (rawTime) {
                const timeParts = String(rawTime).split(':');
                if (timeParts.length >= 2) {
                    hour = timeParts[0];
                    minute = timeParts[1].substring(0, 2);
                }
            }

            if (year && month && day) {
                const hasFullChart = player.birthChart && (player.birthChart.planets || player.birthChart.houses);
                if (!hasFullChart) setLoading(true);

                const payload = {
                    year: parseInt(year, 10),
                    month: parseInt(month, 10),
                    day: parseInt(day, 10),
                    hour: parseInt(hour, 10),
                    minute: parseInt(minute, 10),
                    latitude: player.latitude || 13.0827,
                    longitude: player.longitude || 80.2707,
                    timezone: player.timezone || 5.5
                };

                axios.post('/api/charts/birth-chart', payload)
                    .then(res => {
                        console.log("API Response Data:", res.data);
                        setFetchedChart(res.data);
                        setLoading(false);
                    })
                    .catch(err => {
                        console.error("Error fetching chart:", err);
                        setLoading(false);
                    });
            } else {
                setLoading(false);
            }
        }
    }, [open, player]);

    // Merge fetched chart into player object
    const playerWithChart = useMemo(() => {
        if (!player) return null;
        return { ...player, birthChart: fetchedChart || player.birthChart };
    }, [player, fetchedChart]);

    if (!player) return null;

    return (
        <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth sx={{ zIndex: 1450 }}>
            <DialogTitle sx={{
                bgcolor: visionPro.accent,
                color: visionPro.text,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: `1px solid ${visionPro.border}`
            }}>
                <Box>
                    <Typography variant="h6" fontWeight="900" sx={{ letterSpacing: 0.5 }}>{player.name}</Typography>
                    <Typography variant="caption" sx={{ color: visionPro.textSecondary }}>
                        {player.birthPlace} | {player.dob} {player.birthTime ? `| ${player.birthTime}` : ''}
                    </Typography>
                </Box>
                <IconButton onClick={onClose} sx={{ color: visionPro.text }}><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent sx={{ p: 0, bgcolor: visionPro.background }}>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '300px' }}>
                        <CircularProgress />
                    </Box>
                ) : (
                    <PlayerDetailPanel player={playerWithChart} matchChart={matchChart} initialTab={initialTab} hideHeader={hideHeader} />
                )}
            </DialogContent>
        </Dialog>
    );
};

// --- TAMIL RULES LIST (For Animation - Grouped for all 27 Stars) ---
const TAMIL_RULE_LIST = [
    { id: 1, label: " பொருத்தம் " },

];

// --- RULE APPLYING DIALOG ---
const RuleApplyingDialog = ({ open, completedRules }) => {
    return (
        <Dialog
            open={open}
            maxWidth="sm"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: '20px',
                    bgcolor: '#FFFBF5',
                    p: 2,
                    border: '2px solid #FFC107'
                }
            }}
        >
            <DialogTitle sx={{ textAlign: 'center', color: '#FF6F00', fontWeight: '900', fontSize: '1.2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                <CircularProgress size={40} sx={{ color: '#FF6F00' }} />
                கணிப்பு விதிகள் சரிபார்க்கப்படுகிறது...
                <Typography variant="caption" sx={{ color: '#F57C00' }}>Applying Astrological Prediction Rules</Typography>
            </DialogTitle>
            <DialogContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
                    {TAMIL_RULE_LIST.map((rule, index) => {
                        const isCompleted = completedRules.includes(rule.id);
                        const isCurrent = !isCompleted && (index === 0 || completedRules.includes(TAMIL_RULE_LIST[index - 1].id));

                        return (
                            <Box
                                key={rule.id}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 2,
                                    p: 1.5,
                                    borderRadius: '12px',
                                    bgcolor: isCompleted ? 'rgba(76, 175, 80, 0.1)' : (isCurrent ? 'rgba(255, 193, 7, 0.1)' : 'white'),
                                    border: '1px solid',
                                    borderColor: isCompleted ? '#4CAF50' : (isCurrent ? '#FFC107' : 'rgba(0,0,0,0.05)'),
                                    transition: 'all 0.3s ease',
                                    transform: isCurrent ? 'scale(1.02)' : 'scale(1)'
                                }}
                            >
                                <Box sx={{
                                    width: 24, height: 24, borderRadius: '50%',
                                    bgcolor: isCompleted ? '#4CAF50' : (isCurrent ? '#FFC107' : '#E0E0E0'),
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: 'white', fontSize: '0.8rem', fontWeight: 'bold'
                                }}>
                                    {isCompleted ? '✓' : (index + 1)}
                                </Box>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        fontWeight: isCompleted || isCurrent ? 'bold' : 'normal',
                                        color: isCompleted ? '#2E7D32' : (isCurrent ? '#FF6F00' : '#9E9E9E'),
                                        flexGrow: 1
                                    }}
                                >
                                    {rule.label}
                                </Typography>
                                {isCompleted && <Typography variant="caption" sx={{ color: '#4CAF50', fontWeight: 'bold' }}>APPLIED</Typography>}
                                {isCurrent && <CircularProgress size={16} sx={{ color: '#FF6F00' }} />}
                            </Box>
                        );
                    })}
                </Box>
            </DialogContent>
        </Dialog>
    );
};

// --- TEAM SELECTOR WITH SEARCH & GROUP TREE ---
const TeamSelector = ({ label, value, onChange, groups = [], placeholder = "Select Team" }) => {
    const [anchorEl, setAnchorEl] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedGroups, setExpandedGroups] = useState(new Set(['T20', 'ODI', 'General'])); // All open by default

    const handleClick = (event) => setAnchorEl(event.currentTarget);
    const handleClose = () => {
        setAnchorEl(null);
        setSearchTerm('');
    };

    const toggleGroup = (type) => {
        const newSet = new Set(expandedGroups);
        if (newSet.has(type)) newSet.delete(type);
        else newSet.add(type);
        setExpandedGroups(newSet);
    };

    const selectedTeam = groups.find(g => g._id === value);
    const open = Boolean(anchorEl);

    // Filter and Categorize
    const filteredGroups = groups.filter(g =>
        g.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.leagueType?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const categories = {
        'T20': filteredGroups.filter(g => g.leagueType === 'T20'),
        'ODI': filteredGroups.filter(g => g.leagueType === 'ODI'),
        'General': filteredGroups.filter(g => g.leagueType !== 'T20' && g.leagueType !== 'ODI')
    };

    return (
        <Box sx={{ width: '100%' }}>
            <Box
                onClick={handleClick}
                sx={{
                    p: { xs: 0.8, sm: 1 },
                    borderRadius: '10px',
                    bgcolor: 'rgba(255, 193, 7, 0.08)',
                    border: '1.5px solid',
                    borderColor: open ? '#FF6F00' : '#FFC107',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'all 0.2s',
                    minHeight: 44,
                    '&:hover': { bgcolor: 'rgba(255, 193, 7, 0.12)', borderColor: '#FF6F00' }
                }}
            >
                <Box sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', mr: 0.5 }}>
                    <Typography variant="caption" sx={{ color: '#FF6F00', fontWeight: 'bold', fontSize: '0.68rem', mb: -0.2 }}>{label}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: '900', color: selectedTeam ? '#111' : '#666', fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {selectedTeam ? selectedTeam.name : placeholder}
                    </Typography>
                </Box>
                <KeyboardArrowDownIcon sx={{ color: '#FF6F00', fontSize: 18, transform: open ? 'rotate(180deg)' : 'none', transition: '0.2s', flexShrink: 0 }} />
            </Box>

            <Popover
                open={open}
                anchorEl={anchorEl}
                onClose={handleClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                PaperProps={{
                    sx: {
                        width: anchorEl ? anchorEl.clientWidth : 300,
                        maxHeight: 450,
                        borderRadius: '12px',
                        mt: 1,
                        boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                        border: '1px solid rgba(0,0,0,0.08)',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column'
                    }
                }}
            >
                {/* Search Header */}
                <Box sx={{ p: 1.5, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <Paper
                        elevation={0}
                        sx={{
                            p: '2px 8px',
                            display: 'flex',
                            alignItems: 'center',
                            bgcolor: 'white',
                            border: '1px solid #cbd5e1',
                            borderRadius: '8px'
                        }}
                    >
                        <SearchIcon sx={{ color: '#94a3b8', fontSize: 20 }} />
                        <InputBase
                            placeholder="Search team or league..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            fullWidth
                            sx={{ ml: 1, fontSize: '0.875rem' }}
                            autoFocus
                        />
                    </Paper>
                </Box>

                {/* Tree List */}
                <List sx={{ p: 0, overflowY: 'auto', flexGrow: 1 }}>
                    {Object.entries(categories).map(([type, list]) => {
                        if (list.length === 0 && searchTerm) return null;
                        const isExpanded = expandedGroups.has(type);
                        const icon = type === 'T20' ? <SportsCricketIcon sx={{ color: '#FF6F00' }} /> :
                            type === 'ODI' ? <EmojiEventsIcon sx={{ color: '#FF6F00' }} /> :
                                <GroupsIcon sx={{ color: '#FF6F00' }} />;

                        return (
                            <React.Fragment key={type}>
                                <ListItemButton
                                    onClick={() => toggleGroup(type)}
                                    sx={{
                                        bgcolor: 'rgba(255,193,7,0.05)',
                                        borderBottom: '1px solid rgba(0,0,0,0.03)',
                                        py: 1
                                    }}
                                >
                                    <ListItemIcon sx={{ minWidth: 36 }}>{icon}</ListItemIcon>
                                    <ListItemText
                                        primary={`${type} Leagues`}
                                        primaryTypographyProps={{ fontWeight: '800', fontSize: '0.85rem', color: '#FF6F00' }}
                                    />
                                    {isExpanded ? <ExpandLessIcon sx={{ fontSize: 18 }} /> : <ExpandMoreIcon sx={{ fontSize: 18 }} />}
                                </ListItemButton>

                                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                    <List component="div" disablePadding>
                                        {list.length > 0 ? list.map((team) => (
                                            <ListItemButton
                                                key={team._id}
                                                onClick={() => {
                                                    onChange(team._id);
                                                    handleClose();
                                                }}
                                                selected={value === team._id}
                                                sx={{
                                                    pl: 6,
                                                    py: 1,
                                                    '&.Mui-selected': { bgcolor: 'rgba(255, 111, 0, 0.08)', borderLeft: '3px solid #FF6F00' },
                                                    '&.Mui-selected:hover': { bgcolor: 'rgba(255, 111, 0, 0.12)' }
                                                }}
                                            >
                                                <ListItemText
                                                    primary={team.name}
                                                    primaryTypographyProps={{
                                                        fontSize: '0.9rem',
                                                        fontWeight: value === team._id ? 'bold' : '500',
                                                        color: value === team._id ? '#FF6F00' : '#333'
                                                    }}
                                                />
                                            </ListItemButton>
                                        )) : (
                                            <ListItem sx={{ pl: 6, py: 1 }}>
                                                <ListItemText
                                                    primary="No teams in this category"
                                                    primaryTypographyProps={{ fontSize: '0.8rem', fontStyle: 'italic', color: '#999' }}
                                                />
                                            </ListItem>
                                        )}
                                    </List>
                                </Collapse>
                            </React.Fragment>
                        );
                    })}
                </List>
            </Popover>
        </Box>
    );
};

const MatchWizardDialog = (props) => {
    const { open, onClose, groups, setGroups, token, hideHeader = false, initialAnalysisMatch = null, onAnalysisMatchConsumed = null, onOpenPlayerChart = null } = props;
    const dispatch = useDispatch();
    const results = useSelector(state => state.predictions.matchResults);
    const playerPredictions = useSelector(state => state.predictions.playerPredictions);
    const timelineData = useSelector(state => state.predictions.timelineData);
    const reduxMatchChart = useSelector(state => state.predictions.matchChart);
    const batFirstTeam = useSelector(state => state.predictions.batFirstTeam || 'teamA');

    const {
        teamA, setTeamA,
        teamB, setTeamB,
        selectedPlayers,
        setSelectedPlayers,
        onSave
    } = props;

    const [matchChart, setMatchChart] = useState(null);
    const [filterA, setFilterA] = useState(false);
    const [filterB, setFilterB] = useState(false);
    const [activeInningsTab, setActiveInningsTab] = useState('ALL'); // 'ALL', 'INN1', 'INN2', 'WAVE'
    const [showMomentumWave, setShowMomentumWave] = useState(true);
    const [matchDetails, setMatchDetails] = useState({
        date: new Date().toISOString().split('T')[0],
        time: '19:30',
        location: 'Mumbai',
        lat: 19.076,
        long: 72.877,
        timezone: 5.5
    });
    const [isFullView, setIsFullView] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const wizardPredictionRef = useRef(null);

    // Rule Animation State
    const [ruleDialogOpen, setRuleDialogOpen] = useState(false);
    const [completedRules, setCompletedRules] = useState([]);

    const appliedMatchIdRef = useRef(null);
    const pendingRecalcChartRef = useRef(null);
    const [nowMs, setNowMs] = useState(() => Date.now());

    // Impact Player Dialog State
    const [impactDialogOpen, setImpactDialogOpen] = useState(false);
    const [impactTargetTeamId, setImpactTargetTeamId] = useState('');
    const [impactTargetTeamName, setImpactTargetTeamName] = useState('');
    const [impactSearch, setImpactSearch] = useState('');
    const [impactSearchResults, setImpactSearchResults] = useState([]);
    const [impactSearching, setImpactSearching] = useState(false);
    const [impactAddingId, setImpactAddingId] = useState(null);

    // Live Score (Current Batsmen & Bowler) State for Left Sidebar + H2H
    const [liveCricbuzzId, setLiveCricbuzzId] = useState('');
    const [liveMatchesList, setLiveMatchesList] = useState([]);
    const [liveScoreInfo, setLiveScoreInfo] = useState(null);
    const [liveScoreLoading, setLiveScoreLoading] = useState(false);
    const [syncingPlaying11, setSyncingPlaying11] = useState(false);

    const handleSyncLivePlaying11 = async () => {
        if (!liveCricbuzzId) return;
        setSyncingPlaying11(true);
        try {
            const authToken = token || localStorage.getItem('token');
            const baseUrl = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');
            const activeMatch = liveMatchesList.find(m => String(m.match_id) === String(liveCricbuzzId));
            const matchTitle = activeMatch?.title || initialAnalysisMatch?.title || '';

            // 1. Force refresh squad & Playing 11 on server
            const syncRes = await axios.post(`${baseUrl}/api/players/sync-live-squad`, {
                matchId: liveCricbuzzId,
                matchTitle,
                forceRefresh: true
            }, {
                headers: { 'x-auth-token': authToken }
            });

            // 2. Reload updated groups into UI state
            const grpRes = await axios.get(`${baseUrl}/api/groups`, {
                headers: { 'x-auth-token': authToken }
            });
            if (Array.isArray(grpRes.data) && typeof setGroups === 'function') {
                setGroups(grpRes.data);
            }

            const synced = syncRes.data?.syncedGroups;
            if (Array.isArray(synced) && synced.length >= 2) {
                setTeamA(synced[0].id);
                setTeamB(synced[1].id);
            }

            // 3. Also refresh live score
            await fetchLiveScoreForMatch(liveCricbuzzId);
        } catch (err) {
            console.error('Sync Playing 11 error:', err);
            alert(err.response?.data?.msg || 'Failed to sync Playing 11');
        } finally {
            setSyncingPlaying11(false);
        }
    };

    const fetchLiveScoreForMatch = async (cbId) => {
        if (!cbId) return;
        setLiveScoreLoading(true);
        try {
            const authToken = token || localStorage.getItem('token');
            const baseUrl = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');
            const res = await axios.get(`${baseUrl}/api/players/live-score/${cbId}`, {
                headers: { 'x-auth-token': authToken }
            });
            if (res.data?.status === 'success') {
                const bats = Array.isArray(res.data.current_batsmen) ? res.data.current_batsmen : [];
                setLiveScoreInfo({
                    score: res.data.score && res.data.score !== 'score not found' ? res.data.score : '',
                    striker: bats[0]?.name && bats[0].name !== 'score not found' ? bats[0].name : '',
                    strikerScore: bats[0]?.score && bats[0].score !== 'score not found' ? bats[0].score : '',
                    nonStriker: bats[1]?.name && bats[1].name !== 'score not found' ? bats[1].name : '',
                    nonStrikerScore: bats[1]?.score && bats[1].score !== 'score not found' ? bats[1].score : '',
                    bowler: res.data.current_bowler?.name && res.data.current_bowler.name !== 'score not found' ? res.data.current_bowler.name : ''
                });
            }
        } catch (err) {
            console.warn('Live score fetch error:', err.message);
        } finally {
            setLiveScoreLoading(false);
        }
    };

    // Capture Cricbuzz ID if opened from Live Match Sync, or load live matches list
    useEffect(() => {
        if (!open) {
            setLiveCricbuzzId('');
            setLiveScoreInfo(null);
            return;
        }
        if (initialAnalysisMatch?.matchId) {
            setLiveCricbuzzId(String(initialAnalysisMatch.matchId));
        }
        const loadLiveList = async () => {
            try {
                const authToken = token || localStorage.getItem('token');
                const baseUrl = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');
                const res = await axios.get(`${baseUrl}/api/players/live-matches`, {
                    headers: { 'x-auth-token': authToken }
                });
                const list = (res.data?.matches || []).filter(m => m.status === 'live');
                setLiveMatchesList(list);
            } catch (_) {}
        };
        loadLiveList();
    }, [open, initialAnalysisMatch, token]);

    // Auto-match live Cricbuzz match by selected Team A / Team B names if not already set
    useEffect(() => {
        if (!open || liveCricbuzzId || !teamA || !teamB || liveMatchesList.length === 0) return;
        const nameA = (groups.find(g => g._id === teamA)?.name || '').toLowerCase();
        const nameB = (groups.find(g => g._id === teamB)?.name || '').toLowerCase();
        const matched = liveMatchesList.find(m => {
            const t = (m.title || '').toLowerCase();
            const partA = nameA.split('(')[0].trim();
            const partB = nameB.split('(')[0].trim();
            return (partA && t.includes(partA)) || (partB && t.includes(partB));
        });
        if (matched?.match_id) {
            setLiveCricbuzzId(String(matched.match_id));
        }
    }, [open, liveCricbuzzId, teamA, teamB, groups, liveMatchesList]);

    // Fetch live score immediately & refresh every 30s
    useEffect(() => {
        if (!open || !liveCricbuzzId) return;
        fetchLiveScoreForMatch(liveCricbuzzId);
        const timer = setInterval(() => fetchLiveScoreForMatch(liveCricbuzzId), 30000);
        return () => clearInterval(timer);
    }, [open, liveCricbuzzId]);

    useEffect(() => {
        if (!open) return;
        setNowMs(Date.now());
        const timer = setInterval(() => setNowMs(Date.now()), 15000);
        return () => clearInterval(timer);
    }, [open]);

    const liveSlotInfo = useMemo(() => {
        const activeChart = matchChart || reduxMatchChart;
        const timeline = activeChart?.lagnaTimeline || activeChart?.data?.lagnaTimeline;
        if (!Array.isArray(timeline) || timeline.length === 0) return null;
        let lagnaCount = 0;
        let nakCount = 0;
        let prevLagna = null;
        let prevNak = null;
        for (const slot of timeline) {
            if (slot.lagna !== prevLagna) {
                lagnaCount++;
                prevLagna = slot.lagna;
            }
            if (slot.nakshatra !== prevNak) {
                nakCount++;
                prevNak = slot.nakshatra;
            }
            const sMs = new Date(slot.start).getTime();
            const eMs = new Date(slot.end).getTime();
            if (Number.isFinite(sMs) && Number.isFinite(eMs) && nowMs >= sMs && nowMs < eMs) {
                return { lagnaIndex: lagnaCount, nakIndex: nakCount, lagna: slot.lagna };
            }
        }
        return null;
    }, [matchChart, reduxMatchChart, nowMs]);

    // Reset when opening or teams change
    useEffect(() => {
        if (!open) {
            setTeamA('');
            setTeamB('');
            setMatchChart(null);
            dispatch(clearPredictions());
            setRuleDialogOpen(false);
            setCompletedRules([]);
            appliedMatchIdRef.current = null;
        }
    }, [open, setTeamA, setTeamB, dispatch]);

    // Pre-select teams when opened from Live Match Sync
    useEffect(() => {
        if (!open || !initialAnalysisMatch || !Array.isArray(groups) || groups.length === 0) return;

        const findGroupId = (groupId, teamName) => {
            if (groupId && groups.some(g => g._id === groupId)) return groupId;
            if (!teamName) return '';
            const clean = teamName.trim().toLowerCase();
            const match = groups.find(g => {
                const gn = (g.name || '').trim().toLowerCase();
                return gn === clean || gn.includes(clean) || clean.includes(gn);
            });
            return match?._id || '';
        };

        const resolvedA = findGroupId(initialAnalysisMatch.teamAGroupId, initialAnalysisMatch.teamAName);
        const resolvedB = findGroupId(initialAnalysisMatch.teamBGroupId, initialAnalysisMatch.teamBName);

        if (resolvedA && teamA !== resolvedA) setTeamA(resolvedA);
        if (resolvedB && teamB !== resolvedB) setTeamB(resolvedB);
    }, [open, initialAnalysisMatch, groups, teamA, teamB, setTeamA, setTeamB]);

    // Once teams are selected, apply date/time/venue and run prediction
    useEffect(() => {
        if (!open || !initialAnalysisMatch || !teamA || !teamB) return;
        const key = `${initialAnalysisMatch.matchId || initialAnalysisMatch.title}_${teamA}_${teamB}`;
        if (appliedMatchIdRef.current === key) return;

        const timer = setTimeout(() => {
            if (wizardPredictionRef.current?.applyMatchConfig) {
                appliedMatchIdRef.current = key;
                wizardPredictionRef.current.applyMatchConfig(initialAnalysisMatch, true);
                if (onAnalysisMatchConsumed) onAnalysisMatchConsumed();
            }
        }, 100);
        return () => clearTimeout(timer);
    }, [open, initialAnalysisMatch, teamA, teamB, onAnalysisMatchConsumed]);

    // Track expanded rules for players
    const [expandedRules, setExpandedRules] = useState({});

    const toggleRules = (pid) => {
        setExpandedRules(prev => ({ ...prev, [pid]: !prev[pid] }));
    };

    // Update selected players when teams change (auto-recalculate if triggered by Team Swap or Impact Player)
    useEffect(() => {
        const newSelected = [];
        const grpA = Array.isArray(groups) ? groups.find(g => g._id === teamA) : null;
        const grpB = Array.isArray(groups) ? groups.find(g => g._id === teamB) : null;
        if (grpA && Array.isArray(grpA.players)) newSelected.push(...grpA.players.map(p => p?.id).filter(Boolean));
        if (grpB && Array.isArray(grpB.players)) newSelected.push(...grpB.players.map(p => p?.id).filter(Boolean));

        setSelectedPlayers([...new Set(newSelected)]);

        if (pendingRecalcChartRef.current && teamA && teamB) {
            const chartToUse = pendingRecalcChartRef.current;
            pendingRecalcChartRef.current = null;
            const playersA = grpA?.players || [];
            const playersB = grpB?.players || [];
            dispatch(calculatePredictions({
                players: [...playersA, ...playersB],
                matchChart: chartToUse,
                teamB_Ids: playersB.map(p => p.id),
                teamAPlayers: playersA,
                teamBPlayers: playersB,
                batFirstTeam,
                matchStartTime: matchDetails.time || '19:30'
            }));
            return;
        }

        setMatchChart(null);
        dispatch(clearPredictions());
    }, [teamA, teamB, groups, setSelectedPlayers, dispatch]);

    const handleSwapTeams = () => {
        if (!teamA && !teamB) return;
        const activeChart = matchChart || reduxMatchChart;
        if (activeChart) {
            pendingRecalcChartRef.current = activeChart;
        }
        const prevA = teamA;
        const prevB = teamB;
        setTeamA(prevB);
        setTeamB(prevA);
    };

    // Debounced player search for Impact Player modal
    useEffect(() => {
        if (!impactDialogOpen) return;
        const timer = setTimeout(async () => {
            setImpactSearching(true);
            try {
                const authToken = token || localStorage.getItem('token');
                const baseUrl = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');
                const q = impactSearch.trim();
                const url = q
                    ? `${baseUrl}/api/players?search=${encodeURIComponent(q)}&limit=25`
                    : `${baseUrl}/api/players?page=1&limit=25`;
                const res = await axios.get(url, { headers: { 'x-auth-token': authToken } });
                const list = Array.isArray(res.data?.players) ? res.data.players : (Array.isArray(res.data) ? res.data : []);
                setImpactSearchResults(list);
            } catch (err) {
                console.error('Impact player search error:', err);
            } finally {
                setImpactSearching(false);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [impactDialogOpen, impactSearch, token]);

    const handleOpenImpactDialog = (tId, tName) => {
        setImpactTargetTeamId(tId);
        setImpactTargetTeamName(tName);
        setImpactSearch('');
        setImpactDialogOpen(true);
    };

    const handleAddImpactPlayer = async (player) => {
        if (!player || !impactTargetTeamId) return;
        const grp = Array.isArray(groups) ? groups.find(g => g._id === impactTargetTeamId) : null;
        if (!grp) return;

        const pid = player.id || player._id;
        setImpactAddingId(pid);
        try {
            const authToken = token || localStorage.getItem('token');
            const baseUrl = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');
            await axios.post(`${baseUrl}/api/groups/add`, {
                groupName: grp.name,
                playerIds: [pid]
            }, { headers: { 'x-auth-token': authToken } });

            const activeChart = matchChart || reduxMatchChart;
            if (activeChart) {
                pendingRecalcChartRef.current = activeChart;
            }

            if (typeof setGroups === 'function') {
                setGroups(prev => prev.map(g => {
                    if (g._id !== impactTargetTeamId) return g;
                    const exists = (g.players || []).some(p => (p.id || p._id) === pid);
                    if (exists) return g;
                    return {
                        ...g,
                        players: [{ ...player, isImpactPlayer: true }, ...(g.players || [])]
                    };
                }));
            }
            setImpactDialogOpen(false);
        } catch (err) {
            console.error('Failed to add impact player:', err);
            alert(err.response?.data?.msg || 'Failed to add Impact Player');
        } finally {
            setImpactAddingId(null);
        }
    };

    const handleTossToggle = () => {
        const nextBatFirst = batFirstTeam === 'teamA' ? 'teamB' : 'teamA';
        dispatch(setBatFirstTeam(nextBatFirst));
        if (matchChart) {
            const grpA = (groups && Array.isArray(groups)) ? groups.find(g => g._id === teamA) : null;
            const grpB = (groups && Array.isArray(groups)) ? groups.find(g => g._id === teamB) : null;
            const playersA = grpA?.players || [];
            const playersB = grpB?.players || [];
            dispatch(calculatePredictions({
                players: [...playersA, ...playersB],
                matchChart,
                teamB_Ids: playersB.map(p => p.id),
                teamAPlayers: playersA,
                teamBPlayers: playersB,
                batFirstTeam: nextBatFirst,
                matchStartTime: matchDetails.time || '19:30'
            }));
        }
    };

    const handleMatchReady = async (chart, details) => {
        console.log("=== MATCH CHART JSON ===", chart);
        console.log("=== MATCH DETAILS ===", details);

        // 1. Open Rule Dialog
        setRuleDialogOpen(true);
        setCompletedRules([]);

        // 2. Animate Rules Loop
        for (const rule of TAMIL_RULE_LIST) {
            await new Promise(resolve => setTimeout(resolve, 600)); // 600ms delay per rule
            setCompletedRules(prev => [...prev, rule.id]);
        }

        // Short pause after all done
        await new Promise(resolve => setTimeout(resolve, 500));

        // 3. Process Actual Prediction
        setMatchChart(chart);
        if (details) setMatchDetails(details);

        const grpA = (groups && Array.isArray(groups)) ? groups.find(g => g._id === teamA) : null;
        const grpB = (groups && Array.isArray(groups)) ? groups.find(g => g._id === teamB) : null;

        const playersA = grpA?.players || [];
        const playersB = grpB?.players || [];

        // Filter: only predict for players in these two teams
        const allPlayers = [...playersA, ...playersB];
        const teamB_Ids = playersB.map(p => p.id);

        dispatch(calculatePredictions({
            players: allPlayers,
            matchChart: chart,
            teamB_Ids,
            teamAPlayers: playersA,
            teamBPlayers: playersB,
            batFirstTeam,
            matchStartTime: details?.time || '19:30'
        }));

        // 4. Close Rule Dialog
        setRuleDialogOpen(false);
    };

    // --- LIFTED SAVE PREDICTION LOGIC REMOVED FROM HERE ---

    // --- MOBILE RESPONSIVE HOOK ---
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const togglePlayer = (pid) => {
        if (selectedPlayers.includes(pid)) setSelectedPlayers(prev => prev.filter(id => id !== pid));
        else setSelectedPlayers(prev => [...prev, pid]);
    };

    const renderPlayerList = (teamId, teamName, filterActive, setFilterActive) => {
        const grp = Array.isArray(groups) ? groups.find(g => g._id === teamId) : null;
        if (!grp) return null;

        // Inning Focus Logic
        const isTeamA = teamId === teamA;
        const isBattingFirst = (isTeamA && batFirstTeam === 'teamA') || (!isTeamA && batFirstTeam === 'teamB');

        let inningRoleLabel = '';
        let isBattingFocus = false;
        let isBowlingFocus = false;

        if (activeInningsTab === 'INN1') {
            if (isBattingFirst) {
                inningRoleLabel = ' (🏏 1st Inn Batting)';
                isBattingFocus = true;
            } else {
                inningRoleLabel = ' (🎯 1st Inn Bowling)';
                isBowlingFocus = true;
            }
        } else if (activeInningsTab === 'INN2') {
            if (!isBattingFirst) {
                inningRoleLabel = ' (🏏 2nd Inn Batting)';
                isBattingFocus = true;
            } else {
                inningRoleLabel = ' (🎯 2nd Inn Bowling)';
                isBowlingFocus = true;
            }
        }

        // Calculate dynamic role-based points from displayed/filtered players
        const activePlayers = (grp.players || []).filter(p => !filterActive || selectedPlayers.includes(p.id));
        let dynamicBat = 0;
        let dynamicBowl = 0;
        let batCount = 0;
        let bowlCount = 0;

        activePlayers.forEach(p => {
            const res = playerPredictions?.[p.id];
            if (res) {
                if (isBatEligible(p.role) && res.bat) {
                    dynamicBat += (res.bat.score || 0);
                    batCount++;
                }
                if (isBowlEligible(p.role) && res.bowl) {
                    dynamicBowl += (res.bowl.score || 0);
                    bowlCount++;
                }
            }
        });

        // Use filtered dynamic sum if filter is active, otherwise use redux results or fallback
        const myBat = filterActive ? dynamicBat : (teamId === teamA ? (results?.batA ?? dynamicBat) : (results?.batB ?? dynamicBat));
        const myBowl = filterActive ? dynamicBowl : (teamId === teamA ? (results?.bowlA ?? dynamicBowl) : (results?.bowlB ?? dynamicBowl));
        const myScore = teamId === teamA ? (results?.totalA ?? (myBat + myBowl)) : (results?.totalB ?? (myBat + myBowl));

        const oppBat = filterActive ? 0 : (teamId === teamA ? (results?.batB ?? 0) : (results?.batA ?? 0));
        const oppBowl = filterActive ? 0 : (teamId === teamA ? (results?.bowlB ?? 0) : (results?.bowlA ?? 0));
        const opponentScore = teamId === teamA ? (results?.totalB ?? 0) : (results?.totalA ?? 0);

        let isWinner = false;
        if (activeInningsTab === 'INN1' || activeInningsTab === 'INN2') {
            if (isBattingFocus) {
                isWinner = myBat > oppBowl;
            } else {
                isWinner = myBowl > oppBat;
            }
        } else {
            isWinner = results && Number(myScore) > Number(opponentScore);
        }

        return (
            <Paper variant="outlined" sx={{
                p: isMobile ? 1 : 2,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                bgcolor: isWinner
                    ? (hideHeader ? 'rgba(76, 175, 80, 0.1)' : 'rgba(16, 185, 129, 0.1)')
                    : (hideHeader ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)'),
                borderColor: isWinner
                    ? (hideHeader ? 'success.main' : '#10B981')
                    : (hideHeader ? 'rgba(255, 255, 255, 0.1)' : 'rgba(167, 243, 208, 0.5)'),
                borderWidth: isWinner ? 2 : 1,
                borderRadius: '16px',
                color: hideHeader ? 'white' : '#1F2937'
            }}>
                <Box sx={{
                    mb: 2,
                    borderBottom: 1,
                    borderColor: hideHeader ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 193, 7, 0.5)',
                    pb: 1,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexShrink: 0,
                    gap: 1
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="subtitle1" fontWeight="bold" sx={{ color: '#FF6F00', fontSize: isMobile ? '0.8rem' : '1rem' }}>
                            {teamName}
                            <span style={{ fontSize: '0.75rem', color: isBattingFocus ? '#059669' : (isBowlingFocus ? '#DC2626' : '#6B7280'), fontWeight: 'normal', marginLeft: '6px' }}>
                                {inningRoleLabel}
                            </span>
                        </Typography>
                        <Button
                            variant="contained"
                            size="small"
                            onClick={() => {
                                setTimeout(() => {
                                    wizardPredictionRef.current?.runPrediction();
                                }, 100);
                            }}
                            sx={{
                                height: 24,
                                fontSize: '0.65rem',
                                px: 1,
                                bgcolor: '#FF6F00',
                                '&:hover': { bgcolor: '#E65100' },
                                borderRadius: '12px',
                                textTransform: 'none',
                                fontWeight: 'bold'
                            }}
                        >
                            Predict
                        </Button>
                        <Button
                            variant="outlined"
                            size="small"
                            onClick={() => handleOpenImpactDialog(teamId, teamName)}
                            sx={{
                                height: 24,
                                fontSize: '0.65rem',
                                px: 1,
                                borderColor: '#7C3AED',
                                color: '#7C3AED',
                                '&:hover': { bgcolor: 'rgba(124, 58, 237, 0.08)', borderColor: '#6D28D9' },
                                borderRadius: '12px',
                                textTransform: 'none',
                                fontWeight: 'bold'
                            }}
                        >
                            + Impact
                        </Button>
                    </Box>
                    {results && (
                        <Tooltip
                            title={
                                activeInningsTab === 'INN1' || activeInningsTab === 'INN2'
                                    ? (isBattingFocus
                                        ? `Batting: Batters + All-Rounders (${batCount} players)`
                                        : `Bowling: Bowlers + All-Rounders (${bowlCount} players)`)
                                    : `Batting (Bat+All): ${myBat} pts | Bowling (Bowl+All): ${myBowl} pts`
                            }
                            arrow
                        >
                            <Chip
                                label={
                                    activeInningsTab === 'INN1'
                                        ? (isBattingFocus ? `1st Inn Bat: ${myBat} pts (Bat+All)` : `1st Inn Bowl: ${myBowl} pts (Bowl+All)`)
                                        : activeInningsTab === 'INN2'
                                            ? (isBattingFocus ? `2nd Inn Bat: ${myBat} pts (Bat+All)` : `2nd Inn Bowl: ${myBowl} pts (Bowl+All)`)
                                            : `Score: ${myScore} (b=${myBat}, bw=${myBowl})`
                                }
                                color={isWinner ? "success" : "default"}
                                variant={isWinner ? "filled" : "outlined"}
                                size="small"
                                sx={{ fontWeight: 'bold' }}
                            />
                        </Tooltip>
                    )}
                </Box>

                {/* --- MOBILE VIEW (CARDS) --- */}
                {isMobile ? (
                    <Box sx={{ flexGrow: 1, overflowY: 'auto', minHeight: 0 }}>
                        {/* Select All + Filter Button */}
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1, pl: 1, gap: 1 }}>
                            <Checkbox
                                size="small"
                                indeterminate={
                                    grp.players.some(p => selectedPlayers.includes(p.id)) &&
                                    !grp.players.every(p => selectedPlayers.includes(p.id))
                                }
                                checked={grp.players.every(p => selectedPlayers.includes(p.id))}
                                onChange={() => {
                                    const allIds = grp.players.map(p => p.id);
                                    if (allIds.every(id => selectedPlayers.includes(id))) {
                                        setSelectedPlayers(prev => prev.filter(id => !allIds.includes(id)));
                                    } else {
                                        setSelectedPlayers(prev => [...new Set([...prev, ...allIds])]);
                                    }
                                }}
                            />
                            <Typography variant="caption" fontWeight="bold">Select All</Typography>
                            <Box sx={{ flexGrow: 1 }} />
                            <Button
                                size="small"
                                variant={filterActive ? "contained" : "outlined"}
                                onClick={() => setFilterActive(!filterActive)}
                                sx={{
                                    fontSize: '0.65rem',
                                    px: 1.5,
                                    py: 0.3,
                                    borderRadius: '20px',
                                    bgcolor: filterActive ? '#FF6F00' : 'transparent',
                                    borderColor: '#FFC107',
                                    color: filterActive ? 'white' : '#FF6F00',
                                    '&:hover': { bgcolor: filterActive ? '#E65100' : 'rgba(255, 193, 7, 0.1)' }
                                }}
                            >
                                {filterActive ? '✓ Filtered' : 'Filter'}
                            </Button>
                        </Box>

                        {/* Player List - sorted by selection when filter is active */}
                        {[...(grp.players || [])]
                            .filter(p => !filterActive || selectedPlayers.includes(p.id))
                            .sort((a, b) => {
                                // 1. Role Order (Batsman -> All Rounder -> Bowler)
                                const rolePriority = {
                                    'Batsman': 1, 'WK-Batsman': 1, 'BAT': 1, 'WK': 1,
                                    'All Rounder': 2, 'ALL': 2,
                                    'Bowler': 3, 'BOWL': 3
                                };
                                const roleA = rolePriority[a.role] || (a.role && rolePriority[a.role.toUpperCase()]) || 4;
                                const roleB = rolePriority[b.role] || (b.role && rolePriority[b.role.toUpperCase()]) || 4;
                                if (roleA !== roleB) return roleA - roleB; // Sort by Role first

                                // 2. Matched Rules First (Score > 0)
                                if (playerPredictions) {
                                    const aScore = Math.max(playerPredictions[a.id]?.bat?.score || 0, playerPredictions[a.id]?.bowl?.score || 0);
                                    const bScore = Math.max(playerPredictions[b.id]?.bat?.score || 0, playerPredictions[b.id]?.bowl?.score || 0);
                                    if (aScore > 0 && bScore === 0) return -1;
                                    if (aScore === 0 && bScore > 0) return 1;
                                    if (aScore !== bScore) return bScore - aScore; // Highest score first
                                }

                                // 2. Selected First (if filter active)
                                if (filterActive) {
                                    const aSelected = selectedPlayers.includes(a.id);
                                    const bSelected = selectedPlayers.includes(b.id);
                                    if (aSelected && !bSelected) return -1;
                                    if (!aSelected && bSelected) return 1;
                                }
                                return 0;
                            })
                            .map(p => {
                                const isSel = selectedPlayers.includes(p.id);
                                const res = playerPredictions?.[p.id];
                                const isSpecial = res?.bat?.isSpecial || res?.bowl?.isSpecial;

                                // Zig-Zag Check
                                const allLogs = [...(res?.bat?.report || []), ...(res?.bowl?.report || [])];
                                const isZigZag = allLogs.some(log =>
                                    (typeof log === 'string' && log.includes('Zig-Zag')) ||
                                    (typeof log === 'object' && log.en?.includes('Zig-Zag'))
                                );

                                const dimmed = filterActive && !isSel;
                                return (
                                    <Paper key={p.id} elevation={0} sx={{
                                        p: 1.5, mb: 1,
                                        border: '2px solid',
                                        borderColor: isZigZag ? '#ff9800' : (isSpecial ? '#8A2BE2' : (isSel ? '#FF6F00' : 'rgba(0,0,0,0.08)')),
                                        bgcolor: isZigZag ? '#ffe0b2' : (isSpecial ? 'rgba(138, 43, 226, 0.35)' : (isSel ? 'rgba(255, 111, 0, 0.08)' : 'white')),
                                        borderRadius: '12px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1.5,
                                        opacity: dimmed ? 0.4 : 1,
                                        transition: 'all 0.2s ease',
                                        boxShadow: isZigZag ? '0 2px 8px rgba(255, 152, 0, 0.3)' : (isSpecial ? '0 2px 8px rgba(138, 43, 226, 0.3)' : (isSel ? '0 2px 8px rgba(255, 111, 0, 0.2)' : '0 1px 3px rgba(0,0,0,0.05)'))
                                    }} onClick={() => results ? toggleRules(p.id) : togglePlayer(p.id)}>
                                        <Checkbox
                                            checked={isSel}
                                            size="small"
                                            sx={{ p: 0 }}
                                            onClick={(e) => { e.stopPropagation(); togglePlayer(p.id); }}
                                        />
                                        {/* Avatar Hidden on Mobile as per request */}
                                        {/* <Avatar src={p.profile} sx={{ width: 40, height: 40, fontSize: 14 }}>{p.name[0]}</Avatar> */}
                                        <Box sx={{ flexGrow: 1, ml: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 0.5 }}>
                                            <Typography variant="subtitle2" fontWeight="bold" lineHeight={1.1} fontSize="0.85rem">
                                                {/* Role Icon */}
                                                {getRoleIcon(p.role)}
                                                {p.name}
                                            </Typography>

                                            {/* Prediction Chips (Moved Below Name) */}
                                            {res && (
                                                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 0.2 }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                                                        <Chip label={`B:${res.bat.score}`} size="small" sx={{ height: 18, fontSize: '0.65rem', px: 0.5, bgcolor: res.bat.score >= 1 ? '#e6fffa' : '#f3f4f6', color: res.bat.score >= 1 ? '#059669' : '#374151', border: '1px solid', borderColor: res.bat.score >= 1 ? '#10b981' : '#d1d5db' }} />
                                                        {renderGroupedBadges(res.bat.matchedLagnas, 'lagna')}
                                                        {renderGroupedBadges(res.bat.matchedNakshatras, 'star')}
                                                    </Box>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                                                        <Chip label={`Bo:${res.bowl.score}`} size="small" sx={{ height: 18, fontSize: '0.65rem', fontWeight: 'bold' }} color={res.bowl.score >= 1 ? 'success' : 'default'} />
                                                        {renderGroupedBadges(res.bowl.matchedLagnas, 'lagna')}
                                                        {renderGroupedBadges(res.bowl.matchedNakshatras, 'star')}
                                                    </Box>
                                                </Box>
                                            )}
                                        </Box>

                                        {/* RULES DISPLAY (Mobile) */}
                                        {res && expandedRules[p.id] && (
                                            <Box sx={{ mt: 1, p: 1, bgcolor: '#f8fafc', borderRadius: 1, border: '1px solid #e2e8f0' }}>
                                                <Typography variant="caption" fontWeight="bold" display="block" color="#000" sx={{ mb: 0.5 }}>Target Success List:</Typography>
                                                {[...(res?.bat?.report || []), ...(res?.bowl?.report || [])].map((log, i) => {
                                                    // Zig-Zag Check
                                                    const isZigZag = (typeof log === 'string' && log.includes('Zig-Zag')) || (typeof log === 'object' && log.en?.includes('Zig-Zag'));

                                                    return (
                                                        <Typography key={i} variant="caption" display="block" color={isZigZag ? '#FF9800' : "#000"} sx={{ fontSize: '0.75rem', mb: 0.5, fontFamily: 'monospace', fontWeight: isZigZag ? 'bold' : 'normal' }}>
                                                            {isZigZag && '☀️ '}
                                                            • {typeof log === 'object' && log !== null ?
                                                                (<span><b>{log.ta}</b> <span style={{ color: '#2E7D32' }}>{log.en?.match(/\([+-]?\d+\)/)?.[0] || ""}</span></span>)
                                                                : log}
                                                        </Typography>
                                                    )
                                                })}
                                                {(!res.bat.report?.length && !res.bowl.report?.length) && (
                                                    <Typography variant="caption" color="#000">No specific rules matched.</Typography>
                                                )}
                                            </Box>
                                        )}
                                    </Paper>
                                );
                            })}
                    </Box>
                ) : (
                    /* --- DESKTOP VIEW (TABLE) --- */
                    <Box sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, overflow: 'hidden' }}>
                        {/* Filter Button for Desktop */}
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1, flexShrink: 0 }}>
                            <Button
                                size="small"
                                variant={filterActive ? "contained" : "outlined"}
                                onClick={() => setFilterActive(!filterActive)}
                                sx={{
                                    fontSize: '0.7rem',
                                    px: 2,
                                    py: 0.5,
                                    borderRadius: '20px',
                                    bgcolor: filterActive ? '#FF6F00' : 'transparent',
                                    borderColor: '#FFC107',
                                    color: filterActive ? 'white' : '#FF6F00',
                                    '&:hover': { bgcolor: filterActive ? '#E65100' : 'rgba(255, 193, 7, 0.1)' }
                                }}
                            >
                                {filterActive ? '✓ Filtered' : 'Filter Selected'}
                            </Button>
                        </Box>
                        <TableContainer sx={{ flexGrow: 1, overflow: 'auto', minHeight: 0, maxHeight: 'calc(100vh - 240px)', pb: 8 }}>
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell padding="checkbox" sx={{ bgcolor: 'white' }}>
                                            <Checkbox
                                                size="small"
                                                indeterminate={
                                                    grp.players.some(p => selectedPlayers.includes(p.id)) &&
                                                    !grp.players.every(p => selectedPlayers.includes(p.id))
                                                }
                                                checked={grp.players.every(p => selectedPlayers.includes(p.id))}
                                                onChange={() => {
                                                    const allIds = grp.players.map(p => p.id);
                                                    const allSelected = allIds.every(id => selectedPlayers.includes(id));
                                                    if (allSelected) {
                                                        setSelectedPlayers(prev => prev.filter(id => !allIds.includes(id)));
                                                    } else {
                                                        setSelectedPlayers(prev => [...new Set([...prev, ...allIds])]);
                                                    }
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: 'white', color: '#FF6F00' }}>Name</TableCell>
                                        {/* ID Column Header Removed */}
                                        {/* <TableCell sx={{ fontWeight: 'bold', bgcolor: 'transparent', color: '#FF6F00' }}>DOB / Time</TableCell> */}
                                        {/* <TableCell sx={{ fontWeight: 'bold', bgcolor: 'transparent', color: '#FF6F00' }}>Place</TableCell> */}
                                        {results && <TableCell sx={{ fontWeight: 'bold', bgcolor: 'white', color: '#FF6F00' }}>Pred.</TableCell>}
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {[...(grp.players || [])]
                                        .filter(p => !filterActive || selectedPlayers.includes(p.id))
                                        .sort((a, b) => {
                                            // 1. Role Order (Batsman -> All Rounder -> Bowler)
                                            const rolePriority = {
                                                'Batsman': 1, 'WK-Batsman': 1, 'BAT': 1, 'WK': 1,
                                                'All Rounder': 2, 'ALL': 2,
                                                'Bowler': 3, 'BOWL': 3
                                            };
                                            const roleA = rolePriority[a.role] || (a.role && rolePriority[a.role.toUpperCase()]) || 4;
                                            const roleB = rolePriority[b.role] || (b.role && rolePriority[b.role.toUpperCase()]) || 4;
                                            if (roleA !== roleB) return roleA - roleB; // Sort by Role first

                                            // 2. Matched Rules First (Score > 0)
                                            if (playerPredictions) {
                                                const aScore = Math.max(playerPredictions[a.id]?.bat?.score || 0, playerPredictions[a.id]?.bowl?.score || 0);
                                                const bScore = Math.max(playerPredictions[b.id]?.bat?.score || 0, playerPredictions[b.id]?.bowl?.score || 0);
                                                if (aScore > 0 && bScore === 0) return -1;
                                                if (aScore === 0 && bScore > 0) return 1;
                                                if (aScore !== bScore) return bScore - aScore; // Highest score first
                                            }

                                            // 2. Selected First (if filter active)
                                            if (filterActive) {
                                                const aSelected = selectedPlayers.includes(a.id);
                                                const bSelected = selectedPlayers.includes(b.id);
                                                if (aSelected && !bSelected) return -1;
                                                if (!aSelected && bSelected) return 1;
                                            }
                                            return 0;
                                        })
                                        .map(p => {
                                            const isSel = selectedPlayers.includes(p.id);
                                            const res = playerPredictions?.[p.id];
                                            const dimmed = filterActive && !isSel;
                                            const isSpecial = res?.bat?.isSpecial || res?.bowl?.isSpecial;

                                            // Zig-Zag Check
                                            const allLogs = [...(res?.bat?.report || []), ...(res?.bowl?.report || [])];
                                            const isZigZag = allLogs.some(log =>
                                                (typeof log === 'string' && log.includes('Zig-Zag')) ||
                                                (typeof log === 'object' && log.en?.includes('Zig-Zag'))
                                            );

                                            // Live Current Lagna Match Check (e.g. L2 active right now)
                                            const allMatchedLagnas = [...(res?.bat?.matchedLagnas || []), ...(res?.bowl?.matchedLagnas || [])];
                                            const hasLiveLagna = Boolean(
                                                liveSlotInfo?.lagnaIndex &&
                                                allMatchedLagnas.some(item => typeof item === 'object' && Number(item.index) === liveSlotInfo.lagnaIndex)
                                            );

                                            return (
                                                <React.Fragment key={p.id}>
                                                    <TableRow
                                                        hover
                                                        onClick={() => results ? toggleRules(p.id) : togglePlayer(p.id)}
                                                        sx={{
                                                            cursor: 'pointer',
                                                            bgcolor: isZigZag ? '#ffe0b2 !important' : (isSpecial ? 'rgba(138, 43, 226, 0.35)' : (hasLiveLagna ? 'rgba(16, 185, 129, 0.10) !important' : (isSel ? 'rgba(255, 111, 0, 0.08)' : 'inherit'))),
                                                            borderLeft: hasLiveLagna ? '4px solid #10B981' : (isZigZag ? '4px solid #ff9800' : (isSpecial ? '4px solid #8A2BE2' : 'none')),
                                                            ...(hasLiveLagna ? {
                                                                '& td, & th': {
                                                                    borderTop: '2px solid #10B981 !important',
                                                                    borderBottom: '2px solid #10B981 !important'
                                                                },
                                                                '& td:first-of-type, & th:first-of-type': {
                                                                    borderLeft: '4px solid #10B981 !important'
                                                                },
                                                                '& td:last-of-type, & th:last-of-type': {
                                                                    borderRight: '2px solid #10B981 !important'
                                                                }
                                                            } : {}),
                                                            opacity: dimmed ? 0.4 : 1,
                                                            transition: 'all 0.2s ease'
                                                        }}
                                                    >
                                                        <TableCell padding="checkbox">
                                                            <Checkbox
                                                                checked={isSel}
                                                                size="small"
                                                                onClick={(e) => { e.stopPropagation(); togglePlayer(p.id); }}
                                                            />
                                                        </TableCell>
                                                        <TableCell>
                                                            <Tooltip title="ஜாதகம் பார்க்க (View Horoscope)" arrow placement="top">
                                                                <Box
                                                                    onClick={(e) => {
                                                                        if (onOpenPlayerChart) {
                                                                            e.stopPropagation();
                                                                            onOpenPlayerChart(p, matchChart);
                                                                        }
                                                                    }}
                                                                    sx={{
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: 1,
                                                                        cursor: 'pointer',
                                                                        borderRadius: '8px',
                                                                        px: 0.6,
                                                                        py: 0.3,
                                                                        mx: -0.6,
                                                                        '&:hover': {
                                                                            bgcolor: 'rgba(255, 111, 0, 0.12)',
                                                                            '& .player-name-text': { color: '#E65100', textDecoration: 'underline' }
                                                                        }
                                                                    }}
                                                                >
                                                                    <Avatar src={p.profile} sx={{ width: 24, height: 24, fontSize: 10 }}>{p.name[0]}</Avatar>
                                                                    <Typography className="player-name-text" variant="body2" fontWeight={isSel ? 'bold' : 'normal'}>
                                                                        <span style={{ marginRight: '6px', fontSize: '1rem' }} title={p.role}>
                                                                            {getRoleIcon(p.role)}
                                                                        </span>

                                                                        {p.name}
                                                                    </Typography>
                                                                    {p.isImpactPlayer && (
                                                                        <Chip
                                                                            size="small"
                                                                            label="IMPACT"
                                                                            sx={{
                                                                                height: 17,
                                                                                fontSize: '0.56rem',
                                                                                fontWeight: 900,
                                                                                bgcolor: '#7C3AED',
                                                                                color: '#fff'
                                                                            }}
                                                                        />
                                                                    )}
                                                                    {hasLiveLagna && (
                                                                        <Chip
                                                                            size="small"
                                                                            label={`L${liveSlotInfo.lagnaIndex} LIVE`}
                                                                            sx={{
                                                                                height: 17,
                                                                                fontSize: '0.58rem',
                                                                                fontWeight: 900,
                                                                                bgcolor: '#10B981',
                                                                                color: '#fff'
                                                                            }}
                                                                        />
                                                                    )}
                                                                    {onOpenPlayerChart && (
                                                                        <Chip
                                                                            size="small"
                                                                            label="📊 Stats"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                onOpenPlayerChart(p, matchChart, 3);
                                                                            }}
                                                                            sx={{
                                                                                height: 18,
                                                                                fontSize: '0.58rem',
                                                                                fontWeight: 800,
                                                                                bgcolor: '#EEF2FF',
                                                                                color: '#4338CA',
                                                                                border: '1px solid #C7D2FE',
                                                                                cursor: 'pointer',
                                                                                '&:hover': { bgcolor: '#E0E7FF' }
                                                                            }}
                                                                        />
                                                                    )}
                                                                </Box>
                                                            </Tooltip>
                                                        </TableCell>
                                                        {/* ID Cell Removed */}
                                                        {/* <TableCell>
                                             <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                                <Typography variant="caption" sx={{ fontWeight: 'bold' }}>{p.dob}</Typography>
                                                <Typography variant="caption" color="text.secondary">{p.birthTime}</Typography>
                                             </Box>
                                        </TableCell> */}
                                                        {/* <TableCell>
                                            <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 80, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {p.birthPlace}
                                            </Typography>
                                        </TableCell> */}
                                                        {results && (
                                                            <TableCell>
                                                                {res ? (
                                                                    <Box sx={{ display: 'flex', gap: 1, flexDirection: 'column' }}>
                                                                        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
                                                                            <Chip label={`B:${res.bat.score}`} size="small" sx={{ height: 16, fontSize: '0.6rem' }} color={res.bat.score >= 1 ? 'success' : 'default'} />
                                                                            {renderGroupedBadges(res.bat.matchedLagnas, 'lagna')}
                                                                            {renderGroupedBadges(res.bat.matchedNakshatras, 'star')}
                                                                        </Box>
                                                                        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
                                                                            <Chip label={`Bo:${res.bowl.score}`} size="small" sx={{ height: 16, fontSize: '0.6rem' }} color={res.bowl.score >= 1 ? 'success' : 'default'} />
                                                                            {renderGroupedBadges(res.bowl.matchedLagnas, 'lagna')}
                                                                            {renderGroupedBadges(res.bowl.matchedNakshatras, 'star')}
                                                                        </Box>
                                                                    </Box>
                                                                ) : <Typography variant="caption">-</Typography>}
                                                            </TableCell>
                                                        )}
                                                    </TableRow>
                                                    {/* RULES ROW (Desktop) */}
                                                    {
                                                        res && expandedRules[p.id] && (
                                                            <TableRow>
                                                                <TableCell colSpan={4} sx={{ p: 0, borderBottom: 'none' }}>
                                                                    <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                                                        <Typography variant="subtitle2" fontWeight="bold" color="#000" gutterBottom>Target Success List:</Typography>
                                                                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                                                            {[...(res.bat.report || []), ...(res.bowl.report || [])].map((log, i) => {
                                                                                // Zig-Zag Check
                                                                                const isZigZag = (typeof log === 'string' && log.includes('Zig-Zag')) || (typeof log === 'object' && log.en?.includes('Zig-Zag'));

                                                                                return (
                                                                                    <Typography key={i} variant="body2" color={isZigZag ? '#FF9800' : "#000"} sx={{ fontSize: '0.85rem', fontFamily: 'Robo', fontWeight: isZigZag ? 'bold' : 'normal' }}>
                                                                                        {isZigZag && '☀️ '}
                                                                                        • {typeof log === 'object' ?
                                                                                            (<span><b>{log.ta}</b> <span style={{ color: '#E65100', fontWeight: 'bold' }}>{log.en?.match(/\([+-]?\d+\)/)?.[0] || ""}</span> <span style={{ color: '#666', fontSize: '0.75rem' }}>({log.en?.split('(')?.[0] || ""})</span></span>)
                                                                                            : log}
                                                                                    </Typography>
                                                                                )
                                                                            })}
                                                                            {(!res.bat.report?.length && !res.bowl.report?.length) && (
                                                                                <Typography variant="body2" color="#000">No specific rules matched.</Typography>
                                                                            )}
                                                                        </Box>
                                                                    </Box>
                                                                </TableCell>
                                                            </TableRow>
                                                        )
                                                    }
                                                </React.Fragment>
                                            );
                                        })}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Box>
                )
                }
            </Paper >
        );
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullScreen
            TransitionComponent={Slide}
        >
            {/* TOP HEADER BAR (Compact 48px Header with Inputs Toggle) */}
            <AppBar position="static" elevation={0} sx={{ bgcolor: '#FFFDF9', color: '#212121', borderBottom: '1px solid rgba(0,0,0,0.08)', display: isFullView ? 'none' : 'block' }}>
                <Toolbar variant="dense" sx={{ display: 'flex', justifyContent: 'space-between', px: 2, minHeight: 48 }}>
                    {/* Left: Sidebar Toggle Button + Branding */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Button
                            size="small"
                            onClick={() => setIsSidebarOpen(prev => !prev)}
                            startIcon={isSidebarOpen ? <ChevronLeftIcon /> : <ChevronRightIcon />}
                            variant="outlined"
                            sx={{
                                borderRadius: '8px',
                                textTransform: 'none',
                                fontWeight: 'bold',
                                fontSize: '0.78rem',
                                borderColor: '#FF6F00',
                                color: '#FF6F00',
                                bgcolor: isSidebarOpen ? 'rgba(255, 111, 0, 0.05)' : '#FFF3E0',
                                '&:hover': { bgcolor: 'rgba(255, 111, 0, 0.15)', borderColor: '#E65100' }
                            }}
                        >
                            {isSidebarOpen ? '◀ Hide Inputs' : '▶ Show Inputs'}
                        </Button>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <SportsCricketIcon sx={{ color: '#FF6F00', fontSize: 22 }} />
                            <Typography variant="subtitle1" fontWeight="900" sx={{ background: visionPro.gradientPrimary, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: 0.5 }}>
                                ASTRO CRICKET
                            </Typography>
                            <Chip
                                label="MATCH ANALYSIS"
                                size="small"
                                sx={{ bgcolor: 'rgba(255, 111, 0, 0.1)', color: '#E65100', fontWeight: 'bold', fontSize: '0.68rem', height: 20 }}
                            />
                        </Box>
                    </Box>

                    {/* Middle: Active Match Badge + Live Score */}
                    {teamA && teamB && (
                        <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1, bgcolor: '#FFF8E1', px: 1.5, py: 0.3, borderRadius: '20px', border: '1px solid #FFE082' }}>
                            <Typography variant="body2" fontWeight="bold" sx={{ color: '#E65100', fontSize: '0.8rem' }}>
                                {groups.find(g => g._id === teamA)?.name || 'Team A'}
                            </Typography>
                            <Chip label="VS" size="small" sx={{ bgcolor: '#FF6F00', color: 'white', fontWeight: '900', fontSize: '0.62rem', height: 18 }} />
                            <Typography variant="body2" fontWeight="bold" sx={{ color: '#E65100', fontSize: '0.8rem' }}>
                                {groups.find(g => g._id === teamB)?.name || 'Team B'}
                            </Typography>
                            {liveScoreInfo?.score && (
                                <Chip
                                    size="small"
                                    label={`🔴 ${liveScoreInfo.score}`}
                                    sx={{ bgcolor: '#ECFDF5', color: '#059669', border: '1px solid #10B981', fontWeight: 900, fontSize: '0.7rem', height: 20 }}
                                />
                            )}
                        </Box>
                    )}

                    {/* Right: Quick Actions */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Button
                            variant="contained"
                            size="small"
                            onClick={onSave}
                            disabled={selectedPlayers.length === 0}
                            startIcon={<EmojiEventsIcon sx={{ fontSize: 16 }} />}
                            sx={{
                                bgcolor: visionPro.secondary,
                                color: 'white',
                                fontWeight: 'bold',
                                fontSize: '0.75rem',
                                height: 30,
                                px: 1.5,
                                borderRadius: '8px',
                                textTransform: 'none',
                                '&:hover': { bgcolor: '#E65100' },
                                display: (teamA && teamB) ? 'inline-flex' : 'none'
                            }}
                        >
                            Save ({selectedPlayers.length})
                        </Button>
                        <IconButton onClick={() => setIsFullView(!isFullView)} size="small" sx={{ color: '#555' }}>
                            {isFullView ? <FullscreenExitIcon sx={{ fontSize: 20 }} /> : <FullscreenIcon sx={{ fontSize: 20 }} />}
                        </IconButton>
                        <IconButton onClick={onClose} size="small" sx={{ color: '#555' }}>
                            <CloseIcon sx={{ fontSize: 20 }} />
                        </IconButton>
                    </Box>
                </Toolbar>
            </AppBar>

            {/* MAIN 3-COLUMN WORKSPACE: LEFT COLLAPSIBLE SIDEBAR + RIGHT RESULTS PANELS */}
            <Box sx={{
                display: 'flex',
                flexGrow: 1,
                height: isFullView ? '100vh' : 'calc(100vh - 48px)',
                overflow: 'hidden',
                bgcolor: '#F8F9FA'
            }}>
                {/* COLUMN 1: LEFT COLLAPSIBLE SIDEBAR (~340px) */}
                {isSidebarOpen && (
                    <Box sx={{
                        width: { xs: '100%', sm: 340, md: 360 },
                        flexShrink: 0,
                        bgcolor: '#FFFDF9',
                        borderRight: '1px solid rgba(0,0,0,0.08)',
                        height: '100%',
                        overflowY: 'auto',
                        p: 1.2,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1,
                        boxShadow: '2px 0 10px rgba(0,0,0,0.03)',
                        zIndex: 5
                    }}>
                        {/* Match Prediction Control with layout="sidebar" */}
                        <MatchPredictionControl
                            ref={wizardPredictionRef}
                            layout="sidebar"
                            onPredictionComplete={handleMatchReady}
                            token={token}
                            rightSlot={
                                <Box>
                                <Paper elevation={0} sx={{
                                    p: 1.2,
                                    bgcolor: '#FFFBF5',
                                    borderRadius: '12px',
                                    border: '1px solid rgba(255, 111, 0, 0.2)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 0.8
                                }}>
                                    {/* Team Selection Header */}
                                    <Box sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        bgcolor: 'rgba(255, 111, 0, 0.08)',
                                        p: 0.6,
                                        px: 1,
                                        borderRadius: '8px',
                                        border: '1px solid rgba(255, 111, 0, 0.15)'
                                    }}>
                                        <Typography variant="subtitle2" fontWeight="900" sx={{ color: '#FF6F00', display: 'flex', alignItems: 'center', gap: 0.8, fontSize: '0.8rem' }}>
                                            🏏 Team Selection
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                                            {(teamA || teamB) && (
                                                <Tooltip title="Swap Team A & Team B (Auto Recalculate)" arrow>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        onClick={handleSwapTeams}
                                                        startIcon={<SwapHorizIcon sx={{ fontSize: 14 }} />}
                                                        sx={{
                                                            height: 22,
                                                            minWidth: 0,
                                                            px: 0.8,
                                                            fontSize: '0.65rem',
                                                            fontWeight: 800,
                                                            textTransform: 'none',
                                                            borderRadius: '6px',
                                                            borderColor: '#FF6F00',
                                                            color: '#E65100',
                                                            bgcolor: 'white',
                                                            '&:hover': { bgcolor: 'rgba(255, 111, 0, 0.1)' }
                                                        }}
                                                    >
                                                        Swap
                                                    </Button>
                                                </Tooltip>
                                            )}
                                            <Typography variant="caption" sx={{ color: '#E65100', fontWeight: 'bold', bgcolor: 'white', px: 0.8, py: 0.2, borderRadius: '4px', border: '1px solid #FFCC80', fontSize: '0.7rem' }}>
                                                {teamA && teamB ? 'Ready' : 'Choose 2'}
                                            </Typography>
                                        </Box>
                                    </Box>

                                    {/* Team Selectors - Compact Side-by-Side Duel Row */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <TeamSelector
                                                label="TEAM A"
                                                value={teamA}
                                                onChange={(val) => setTeamA(val)}
                                                groups={groups}
                                                placeholder="Team A"
                                            />
                                        </Box>

                                        <Tooltip title="Swap Team A & Team B" arrow>
                                            <IconButton
                                                size="small"
                                                onClick={handleSwapTeams}
                                                sx={{
                                                    width: 26, height: 26, borderRadius: '50%',
                                                    background: visionPro.gradientPrimary, color: 'white',
                                                    boxShadow: '0 2px 6px rgba(255, 111, 0, 0.3)',
                                                    flexShrink: 0,
                                                    '&:hover': { transform: 'scale(1.1)' },
                                                    transition: 'transform 0.15s ease'
                                                }}
                                            >
                                                <SwapHorizIcon sx={{ fontSize: 16 }} />
                                            </IconButton>
                                        </Tooltip>

                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <TeamSelector
                                                label="TEAM B"
                                                value={teamB}
                                                onChange={(val) => setTeamB(val)}
                                                groups={groups}
                                                placeholder="Team B"
                                            />
                                        </Box>
                                    </Box>
                                    </Paper>

                                    {/* LIVE BATSMEN & BOWLER (AUTO-FETCH H2H CARD) */}
                                    <Paper elevation={0} sx={{
                                        p: 1.2,
                                        mt: 1,
                                        bgcolor: '#F0FDF4',
                                        borderRadius: '12px',
                                        border: '1px solid rgba(16, 185, 129, 0.3)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 0.7
                                    }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
                                            <Typography variant="caption" fontWeight="900" sx={{ color: '#065F46', fontSize: '0.75rem' }}>
                                                🔴 Live Batsmen & Bowler
                                            </Typography>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                                                <Tooltip title="Sync exact Playing 11 for this match" arrow>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        disabled={!liveCricbuzzId || syncingPlaying11}
                                                        onClick={handleSyncLivePlaying11}
                                                        sx={{
                                                            minWidth: 0,
                                                            px: 0.7,
                                                            py: 0.1,
                                                            fontSize: '0.62rem',
                                                            fontWeight: 800,
                                                            color: '#B91C1C',
                                                            borderColor: '#FCA5A5',
                                                            bgcolor: '#FEF2F2',
                                                            textTransform: 'none',
                                                            '&:hover': { bgcolor: '#FEE2E2', borderColor: '#EF4444' }
                                                        }}
                                                    >
                                                        {syncingPlaying11 ? '11s...' : '⚡ Sync 11s'}
                                                    </Button>
                                                </Tooltip>
                                                <Button
                                                    size="small"
                                                    variant="text"
                                                    disabled={!liveCricbuzzId || liveScoreLoading}
                                                    onClick={() => fetchLiveScoreForMatch(liveCricbuzzId)}
                                                    sx={{ minWidth: 0, px: 0.6, py: 0.1, fontSize: '0.65rem', fontWeight: 'bold', color: '#059669', textTransform: 'none' }}
                                                >
                                                    {liveScoreLoading ? 'Syncing...' : '🔄 Fetch'}
                                                </Button>
                                            </Box>
                                        </Box>

                                        {liveMatchesList.length > 0 && (
                                            <Select
                                                size="small"
                                                displayEmpty
                                                value={liveCricbuzzId}
                                                onChange={(e) => setLiveCricbuzzId(e.target.value)}
                                                sx={{ fontSize: '0.7rem', bgcolor: 'white', height: 28 }}
                                            >
                                                <MenuItem value="" sx={{ fontSize: '0.72rem' }}>Select Live Match...</MenuItem>
                                                {liveMatchesList.map(m => (
                                                    <MenuItem key={m.match_id} value={String(m.match_id)} sx={{ fontSize: '0.72rem' }}>
                                                        {m.title?.split(',')[0] || m.match_id}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        )}

                                        {liveScoreInfo ? (() => {
                                            const findLiveAstro = (rawName) => {
                                                if (!rawName || !Array.isArray(groups)) return null;
                                                const clean = rawName.replace(/\(.*?\)/g, '').replace(/\*/g, '').trim().toLowerCase();
                                                if (!clean || clean === 'score not found') return null;
                                                const pool = [
                                                    ...(groups.find(g => g._id === teamA)?.players || []),
                                                    ...(groups.find(g => g._id === teamB)?.players || [])
                                                ];
                                                const norm = (n) => (n || '').replace(/\(.*?\)/g, '').trim().toLowerCase();
                                                let matchP = pool.find(p => norm(p.name) === clean)
                                                    || pool.find(p => norm(p.name).includes(clean) || clean.includes(norm(p.name)));
                                                if (!matchP) {
                                                    const parts = clean.split(/\s+/).filter(w => w.length > 1);
                                                    if (parts.length >= 2) {
                                                        matchP = pool.find(p => norm(p.name).includes(parts[0]) && norm(p.name).includes(parts[parts.length - 1]));
                                                    }
                                                }
                                                if (!matchP) {
                                                    const longParts = clean.split(/\s+/).filter(w => w.length > 2);
                                                    const last = longParts[longParts.length - 1];
                                                    if (last) {
                                                        const re = new RegExp(`\\b${last.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
                                                        matchP = pool.find(p => re.test(norm(p.name)));
                                                    }
                                                }
                                                if (!matchP) return null;
                                                const pred = playerPredictions?.[matchP.id] || playerPredictions?.[matchP._id];
                                                return { player: matchP, bat: pred?.bat?.score, bowl: pred?.bowl?.score };
                                            };

                                            const strAstro = findLiveAstro(liveScoreInfo.striker);
                                            const nonStrAstro = findLiveAstro(liveScoreInfo.nonStriker);
                                            const bowlAstro = findLiveAstro(liveScoreInfo.bowler);

                                            const calcShare = (batPts, bowlPts) => {
                                                const s1 = Math.max(0, (batPts ?? 0) + 10);
                                                const s2 = Math.max(0, (bowlPts ?? 0) + 10);
                                                const total = s1 + s2;
                                                if (total === 0) return { batPct: 50, bowlPct: 50 };
                                                const batPct = Math.round((s1 / total) * 100);
                                                return { batPct, bowlPct: 100 - batPct };
                                            };

                                            const shortName = (n) => {
                                                if (!n || n === 'score not found') return '-';
                                                const parts = n.replace(/\(.*?\)/g, '').trim().split(/\s+/);
                                                return parts.length > 1 ? parts[parts.length - 1] : parts[0];
                                            };

                                            const sPts = strAstro?.bat ?? null;
                                            const nsPts = nonStrAstro?.bat ?? null;
                                            const bPts = bowlAstro?.bowl ?? null;
                                            const hasStrH2H = sPts !== null && bPts !== null;
                                            const hasNonStrH2H = Boolean(liveScoreInfo.nonStriker) && nsPts !== null && bPts !== null;
                                            const strShare = hasStrH2H ? calcShare(sPts, bPts) : null;
                                            const nonStrShare = hasNonStrH2H ? calcShare(nsPts, bPts) : null;

                                            return (
                                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, bgcolor: 'white', p: 0.9, borderRadius: '8px', border: '1px solid rgba(16,185,129,0.2)' }}>
                                                    {liveScoreInfo.score && (
                                                        <Typography variant="caption" fontWeight="900" sx={{ color: '#059669', fontSize: '0.74rem' }}>
                                                            🏏 {liveScoreInfo.score}
                                                        </Typography>
                                                    )}
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5 }}>
                                                        <Typography variant="caption" sx={{ color: '#1E293B', fontSize: '0.7rem', fontWeight: 600 }}>
                                                            ⚡ <b>{liveScoreInfo.striker || '-'}</b> {liveScoreInfo.strikerScore ? `(${liveScoreInfo.strikerScore})` : ''}
                                                        </Typography>
                                                        {strAstro?.bat !== undefined && (
                                                            <Chip size="small" label={`B:${strAstro.bat}`} sx={{ height: 16, fontSize: '0.58rem', fontWeight: 800, bgcolor: strAstro.bat > 0 ? '#DCFCE7' : '#F1F5F9', color: strAstro.bat > 0 ? '#166534' : '#475569' }} />
                                                        )}
                                                    </Box>
                                                    {liveScoreInfo.nonStriker && (
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5 }}>
                                                            <Typography variant="caption" sx={{ color: '#475569', fontSize: '0.7rem' }}>
                                                                🏃 <b>{liveScoreInfo.nonStriker}</b> {liveScoreInfo.nonStrikerScore ? `(${liveScoreInfo.nonStrikerScore})` : ''}
                                                            </Typography>
                                                            {nonStrAstro?.bat !== undefined && (
                                                                <Chip size="small" label={`B:${nonStrAstro.bat}`} sx={{ height: 16, fontSize: '0.58rem', fontWeight: 800, bgcolor: nonStrAstro.bat > 0 ? '#DCFCE7' : '#F1F5F9', color: nonStrAstro.bat > 0 ? '#166534' : '#475569' }} />
                                                            )}
                                                        </Box>
                                                    )}
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5 }}>
                                                        <Typography variant="caption" sx={{ color: '#7C3AED', fontSize: '0.7rem', fontWeight: 600 }}>
                                                            🥎 <b>{liveScoreInfo.bowler || '-'}</b>
                                                        </Typography>
                                                        {bowlAstro?.bowl !== undefined && (
                                                            <Chip size="small" label={`Bo:${bowlAstro.bowl}`} sx={{ height: 16, fontSize: '0.58rem', fontWeight: 800, bgcolor: bowlAstro.bowl > 0 ? '#EDE9FE' : '#F1F5F9', color: bowlAstro.bowl > 0 ? '#5B21B6' : '#475569' }} />
                                                        )}
                                                    </Box>

                                                    {(hasStrH2H || hasNonStrH2H) ? (
                                                        <Box sx={{ mt: 0.4, pt: 0.5, borderTop: '1px dashed rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', gap: 0.6 }}>
                                                            {hasStrH2H && (
                                                                <Box>
                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.2 }}>
                                                                        <Typography variant="caption" sx={{ fontSize: '0.6rem', fontWeight: 800, color: '#059669' }}>
                                                                            ⚡ {shortName(liveScoreInfo.striker)} {strShare.batPct}%
                                                                        </Typography>
                                                                        <Typography variant="caption" sx={{ fontSize: '0.6rem', fontWeight: 800, color: '#7C3AED' }}>
                                                                            🥎 {shortName(liveScoreInfo.bowler)} {strShare.bowlPct}%
                                                                        </Typography>
                                                                    </Box>
                                                                    <Box sx={{ height: 5, borderRadius: 3, bgcolor: '#EDE9FE', overflow: 'hidden', display: 'flex' }}>
                                                                        <Box sx={{ width: `${strShare.batPct}%`, bgcolor: '#10B981', transition: 'width 0.3s ease' }} />
                                                                    </Box>
                                                                </Box>
                                                            )}
                                                            {hasNonStrH2H && (
                                                                <Box>
                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.2 }}>
                                                                        <Typography variant="caption" sx={{ fontSize: '0.6rem', fontWeight: 800, color: '#2563EB' }}>
                                                                            🏃 {shortName(liveScoreInfo.nonStriker)} {nonStrShare.batPct}%
                                                                        </Typography>
                                                                        <Typography variant="caption" sx={{ fontSize: '0.6rem', fontWeight: 800, color: '#7C3AED' }}>
                                                                            🥎 {shortName(liveScoreInfo.bowler)} {nonStrShare.bowlPct}%
                                                                        </Typography>
                                                                    </Box>
                                                                    <Box sx={{ height: 5, borderRadius: 3, bgcolor: '#EDE9FE', overflow: 'hidden', display: 'flex' }}>
                                                                        <Box sx={{ width: `${nonStrShare.batPct}%`, bgcolor: '#3B82F6', transition: 'width 0.3s ease' }} />
                                                                    </Box>
                                                                </Box>
                                                            )}
                                                        </Box>
                                                    ) : (
                                                        liveScoreInfo.bowler && liveScoreInfo.bowler !== 'score not found' && (
                                                            <Typography variant="caption" sx={{ fontSize: '0.6rem', color: '#94A3B8', pt: 0.3, borderTop: '1px dashed rgba(0,0,0,0.06)' }}>
                                                                * Click Predict Match / check bowler in squad for H2H %
                                                            </Typography>
                                                        )
                                                    )}
                                                </Box>
                                            );
                                        })() : (
                                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                                                {liveCricbuzzId ? 'Fetching live crease players...' : 'Select a live match to auto-fetch batsmen & bowler.'}
                                            </Typography>
                                        )}

                                        <Button
                                            size="small"
                                            variant="contained"
                                            disabled={!teamA || !teamB}
                                            onClick={() => setActiveInningsTab('H2H')}
                                            sx={{
                                                height: 26,
                                                fontSize: '0.7rem',
                                                fontWeight: 800,
                                                borderRadius: '8px',
                                                textTransform: 'none',
                                                bgcolor: '#059669',
                                                '&:hover': { bgcolor: '#047857' }
                                            }}
                                        >
                                            ⚔️ Show Head-to-Head
                                        </Button>
                                    </Paper>
                                </Box>
                            }
                        />
                    </Box>
                )}

                {/* COLUMNS 2 & 3: MAIN RESULTS WORKSPACE (Expands to 100% when sidebar is closed) */}
                <Box sx={{
                    flex: 1,
                    height: '100%',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    bgcolor: '#FAFAF8'
                }}>
                    {/* INNINGS & MOMENTUM SWITCHER TABS */}
                    {results && teamA && teamB && (
                        <Box sx={{
                            px: { xs: 1, sm: 2 },
                            py: 0.8,
                            bgcolor: '#FFFDF9',
                            borderBottom: `1px solid rgba(0,0,0,0.08)`,
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1
                        }}>
                            <Tabs
                                value={activeInningsTab}
                                onChange={(e, val) => setActiveInningsTab(val)}
                                variant="scrollable"
                                scrollButtons="auto"
                                sx={{
                                    minHeight: 34,
                                    '& .MuiTab-root': {
                                        minHeight: 34,
                                        py: 0.5,
                                        px: 1.5,
                                        fontSize: '0.78rem',
                                        fontWeight: 'bold',
                                        textTransform: 'none',
                                        borderRadius: '10px',
                                        mr: 1,
                                        bgcolor: 'rgba(0,0,0,0.03)',
                                        color: '#4B5563'
                                    },
                                    '& .Mui-selected': {
                                        bgcolor: '#FF6F00 !important',
                                        color: 'white !important'
                                    },
                                    '& .MuiTabs-indicator': { display: 'none' }
                                }}
                            >
                                <Tab value="ALL" label="📊 Complete Match" />
                                <Tab
                                    value="INN1"
                                    label={`1️⃣ 1st Innings: ${batFirstTeam === 'teamA' ? (groups.find(g => g._id === teamA)?.name || 'Team A') : (groups.find(g => g._id === teamB)?.name || 'Team B')} (Bat)`}
                                />
                                <Tab
                                    value="INN2"
                                    label={`2️⃣ 2nd Innings: ${batFirstTeam === 'teamA' ? (groups.find(g => g._id === teamB)?.name || 'Team B') : (groups.find(g => g._id === teamA)?.name || 'Team A')} (Bat)`}
                                />
                                <Tab value="WAVE" label="📈 Trading Waveform Chart" />
                                <Tab value="H2H" label="⚔️ Head to Head" />
                            </Tabs>

                            {/* Quick Toss Control */}
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={handleTossToggle}
                                    startIcon={<SwapHorizIcon sx={{ color: '#FF6F00' }} />}
                                    sx={{
                                        fontSize: '0.72rem',
                                        borderRadius: '20px',
                                        borderColor: 'rgba(255, 111, 0, 0.4)',
                                        color: '#FF6F00',
                                        textTransform: 'none',
                                        fontWeight: 'bold',
                                        bgcolor: 'rgba(255, 111, 0, 0.05)',
                                        '&:hover': { bgcolor: 'rgba(255, 111, 0, 0.12)', borderColor: '#FF6F00' }
                                    }}
                                >
                                    Toss: <strong>{batFirstTeam === 'teamA' ? (groups.find(g => g._id === teamA)?.name || 'Team A') : (groups.find(g => g._id === teamB)?.name || 'Team B')} Bat 1st</strong>
                                </Button>
                            </Box>
                        </Box>
                    )}

                    {/* DYNAMIC MOMENTUM WAVEFORM CHART (Dedicated Tab View) */}
                    {activeInningsTab === 'WAVE' && (
                        <Box sx={{ p: 2, flexGrow: 1, overflow: 'auto' }}>
                            {timelineData && teamA && teamB ? (
                                <MatchMomentumChart
                                    timelineData={timelineData}
                                    teamAName={groups.find(g => g._id === teamA)?.name || 'Team A'}
                                    teamBName={groups.find(g => g._id === teamB)?.name || 'Team B'}
                                    onTossToggle={handleTossToggle}
                                    batFirstTeam={batFirstTeam}
                                />
                            ) : (
                                <Paper sx={{ p: 6, textAlign: 'center', borderRadius: '16px', bgcolor: 'rgba(0,0,0,0.02)' }}>
                                    <Typography variant="h6" color="text.secondary">
                                        Please select both teams in the left panel to view the Trading-Style Momentum Waveform Chart.
                                    </Typography>
                                </Paper>
                            )}
                        </Box>
                    )}

                    {/* HEAD TO HEAD TAB VIEW */}
                    {activeInningsTab === 'H2H' && (
                        <Box sx={{ p: { xs: 1, sm: 2 }, flexGrow: 1, overflow: 'auto' }}>
                            {teamA && teamB ? (
                                <HeadToHeadAnalysis
                                    teamAPlayers={(groups.find(g => g._id === teamA)?.players || [])}
                                    teamBPlayers={(groups.find(g => g._id === teamB)?.players || [])}
                                    teamAName={groups.find(g => g._id === teamA)?.name || 'Team A'}
                                    teamBName={groups.find(g => g._id === teamB)?.name || 'Team B'}
                                    matchChart={matchChart}
                                    timelineData={timelineData}
                                    batFirstTeam={batFirstTeam}
                                    matchStartTime={matchDetails?.time || '19:30'}
                                    matchDate={matchDetails?.date || new Date().toISOString().split('T')[0]}
                                    matchIstTime={matchDetails?.istTime || matchDetails?.time || '19:30'}
                                    matchVenue={matchDetails?.location || ''}
                                    liveStrikerName={liveScoreInfo?.striker || ''}
                                    liveNonStrikerName={liveScoreInfo?.nonStriker || ''}
                                    liveBowlerName={liveScoreInfo?.bowler || ''}
                                    liveScoreText={liveScoreInfo?.score || ''}
                                    token={token}
                                />
                            ) : (
                                <Paper sx={{ p: 6, textAlign: 'center', borderRadius: '16px', bgcolor: 'rgba(0,0,0,0.02)' }}>
                                    <Typography variant="h6" color="text.secondary">
                                        Please select both teams in the left panel to use Head-to-Head Analysis.
                                    </Typography>
                                </Paper>
                            )}
                        </Box>
                    )}

                    {/* SIDE BY SIDE PLAYER TABLES: COLUMN 2 (TEAM A) & COLUMN 3 (TEAM B) */}
                    {activeInningsTab !== 'WAVE' && activeInningsTab !== 'H2H' && (
                        <Box sx={{
                            flexGrow: 1,
                            display: 'flex',
                            gap: 1.5,
                            p: 1.5,
                            pb: 8,
                            overflow: 'hidden',
                            height: (results && teamA && teamB) ? 'calc(100% - 50px)' : '100%'
                        }}>
                            {teamA && teamB ? (
                                <>
                                    {/* COLUMN 2: TEAM A */}
                                    <Box sx={{ flex: 1, height: '100%', overflowY: 'auto' }}>
                                        {renderPlayerList(teamA, groups.find(g => g._id === teamA)?.name || 'Team A', filterA, setFilterA)}
                                    </Box>
                                    {/* COLUMN 3: TEAM B */}
                                    <Box sx={{ flex: 1, height: '100%', overflowY: 'auto' }}>
                                        {renderPlayerList(teamB, groups.find(g => g._id === teamB)?.name || 'Team B', filterB, setFilterB)}
                                    </Box>
                                </>
                            ) : (
                                <Box sx={{
                                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    flexDirection: 'column', gap: 2, color: 'text.secondary', p: 4
                                }}>
                                    <SportsCricketIcon sx={{ fontSize: 72, color: '#FF6F00', opacity: 0.35 }} />
                                    <Typography variant="h6" fontWeight="bold" sx={{ color: '#374151' }}>
                                        Select Both Teams to Begin Analysis
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: '#6B7280', maxWidth: 420, textAlign: 'center' }}>
                                        இடதுபுற பேனலில் (Left Panel) Team A மற்றும் Team B அணிகளைத் தேர்வு செய்து "Predict Match" பட்டனை அழுத்தவும்.
                                    </Typography>
                                </Box>
                            )}
                        </Box>
                    )}
                </Box>
            </Box>

            {/* ADD IMPACT PLAYER DIALOG */}
            <Dialog
                open={impactDialogOpen}
                onClose={() => setImpactDialogOpen(false)}
                maxWidth="sm"
                fullWidth
                sx={{ zIndex: 1450 }}
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{
                    background: 'linear-gradient(90deg, #6D28D9 0%, #7C3AED 100%)',
                    color: 'white',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    py: 1.5
                }}>
                    <Typography variant="subtitle1" fontWeight="900">
                        ⚡ Add Impact Player • {impactTargetTeamName}
                    </Typography>
                    <IconButton onClick={() => setImpactDialogOpen(false)} size="small" sx={{ color: 'white' }}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 2, bgcolor: '#FAF9FF' }}>
                    <TextField
                        fullWidth
                        size="small"
                        autoFocus
                        placeholder="Search player name, place, or role..."
                        value={impactSearch}
                        onChange={(e) => setImpactSearch(e.target.value)}
                        sx={{ mt: 0.5, mb: 2, bgcolor: 'white' }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon sx={{ color: '#7C3AED' }} />
                                </InputAdornment>
                            )
                        }}
                    />

                    {impactSearching ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                            <CircularProgress size={28} sx={{ color: '#7C3AED' }} />
                        </Box>
                    ) : impactSearchResults.length === 0 ? (
                        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                            No players found. Try another name.
                        </Typography>
                    ) : (
                        <List sx={{ maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 0.8 }}>
                            {impactSearchResults.map((p) => {
                                const pid = p.id || p._id;
                                const targetGrp = Array.isArray(groups) ? groups.find(g => g._id === impactTargetTeamId) : null;
                                const alreadyInTeam = Boolean(targetGrp?.players?.some(ep => (ep.id || ep._id) === pid));

                                return (
                                    <ListItem
                                        key={pid}
                                        sx={{
                                            bgcolor: 'white',
                                            borderRadius: '10px',
                                            border: '1px solid rgba(124, 58, 237, 0.15)',
                                            px: 1.5,
                                            py: 0.8
                                        }}
                                        secondaryAction={
                                            <Button
                                                size="small"
                                                variant={alreadyInTeam ? 'outlined' : 'contained'}
                                                disabled={alreadyInTeam || impactAddingId !== null}
                                                onClick={() => handleAddImpactPlayer(p)}
                                                sx={{
                                                    borderRadius: '8px',
                                                    textTransform: 'none',
                                                    fontWeight: 'bold',
                                                    bgcolor: alreadyInTeam ? 'transparent' : '#7C3AED',
                                                    '&:hover': { bgcolor: alreadyInTeam ? 'transparent' : '#6D28D9' }
                                                }}
                                            >
                                                {alreadyInTeam ? 'Added' : (impactAddingId === pid ? 'Adding...' : '+ Add')}
                                            </Button>
                                        }
                                    >
                                        <ListItemIcon sx={{ minWidth: 36 }}>
                                            <Avatar src={p.profile} sx={{ width: 30, height: 30, fontSize: 12, bgcolor: '#EDE9FE', color: '#5B21B6' }}>
                                                {p.name?.[0]}
                                            </Avatar>
                                        </ListItemIcon>
                                        <ListItemText
                                            primary={
                                                <Typography variant="body2" fontWeight="bold" color="#1E293B">
                                                    {getRoleIcon(p.role)} {p.name}
                                                </Typography>
                                            }
                                            secondary={
                                                <Typography variant="caption" color="text.secondary">
                                                    {p.role || 'Player'} {p.dob ? `• ${p.dob}` : ''} {p.birthPlace ? `• ${p.birthPlace}` : ''}
                                                </Typography>
                                            }
                                        />
                                    </ListItem>
                                );
                            })}
                        </List>
                    )}
                </DialogContent>
            </Dialog>

            {/* MATCH CHART POPUP */}
            {matchChart && (
                <Dialog
                    open={!!matchChart}
                    onClose={() => setMatchChart(null)}
                    maxWidth="lg"
                    fullWidth
                    PaperProps={{ sx: { borderRadius: 2 } }}
                >
                    <DialogTitle sx={{
                        bgcolor: '#059669',
                        color: 'white',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        py: 1
                    }}>
                        <Typography variant="subtitle1" fontWeight="bold">
                            📊 Match Chart - {matchDetails.date} {matchDetails.time} | {matchDetails.location}
                        </Typography>
                        <IconButton onClick={() => setMatchChart(null)} size="small" sx={{ color: 'white' }}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </DialogTitle>
                    <DialogContent sx={{ p: 2, bgcolor: '#f8fafc' }}>
                        {/* Dignity Summary with Colors */}
                        <Box sx={{ mb: 2 }}>
                            <Typography variant="subtitle2" fontWeight="bold" gutterBottom>கிரக பலன் சுருக்கம்</Typography>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                {Object.entries(matchChart.planets || {}).map(([planet, data]) => (
                                    <Chip
                                        key={planet}
                                        label={`${planet}: ${data.dignityTamil}`}
                                        size="small"
                                        sx={{
                                            bgcolor: data.dignityColor || '#708090',
                                            color: 'white',
                                            fontWeight: 'bold',
                                            fontSize: '0.75rem'
                                        }}
                                    />
                                ))}
                            </Box>
                        </Box>

                        {/* Planet Details Table */}
                        <Paper sx={{ overflow: 'auto', maxHeight: '400px' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', color: '#000' }}>
                                <thead>
                                    <tr style={{ background: '#059669', color: 'white' }}>
                                        <th style={{ padding: 8 }}>கிரகம்</th>
                                        <th style={{ padding: 8 }}>ராசி</th>
                                        <th style={{ padding: 8 }}>நட்சத்திரம்</th>
                                        <th style={{ padding: 8 }}>நட்சத்திர நாதன்</th>
                                        <th style={{ padding: 8 }}>பாதம்</th>
                                        <th style={{ padding: 8 }}>நிலை</th>
                                        <th style={{ padding: 8 }}>டிகிரி</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {matchChart && Object.entries(matchChart.planets || {}).map(([planet, data]) => (
                                        <tr key={planet} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                            <td style={{ padding: 8, fontWeight: 'bold' }}>{planet}</td>
                                            <td style={{ padding: 8 }}>{data.signTamil} ({data.sign})</td>
                                            <td style={{ padding: 8 }}>{data.nakshatraTamil}</td>
                                            <td style={{ padding: 8 }}>{data.nakshatraLordTamil || data.nakshatraLord}</td>
                                            <td style={{ padding: 8, textAlign: 'center' }}>{data.pada}</td>
                                            <td style={{
                                                padding: 8,
                                                color: data.dignityColor,
                                                fontWeight: 'bold',
                                                backgroundColor: `${data.dignityColor}20`
                                            }}>
                                                {data.dignityTamil}
                                            </td>
                                            <td style={{ padding: 8 }}>{data.formattedDegree}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </Paper>

                        {/* RASI & NAVAMSA CHARTS SIDE-BY-SIDE */}
                        <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 2 }}>
                            <Box sx={{
                                border: '2px solid #059669',
                                borderRadius: 2,
                                p: 1,
                                bgcolor: '#fff',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                            }}>
                                <Typography variant="caption" fontWeight="bold" sx={{ display: 'block', textAlign: 'center', mb: 1 }}>
                                    📊 இராசி கட்டம் (Dignity Colors)
                                </Typography>
                                <RasiChart
                                    data={(() => {
                                        // Transform planets data to houses format
                                        if (!matchChart || !matchChart.planets) return {};

                                        // Sign name to number mapping
                                        const signToNum = {
                                            'Aries': 1, 'Taurus': 2, 'Gemini': 3, 'Cancer': 4,
                                            'Leo': 5, 'Virgo': 6, 'Libra': 7, 'Scorpio': 8,
                                            'Sagittarius': 9, 'Capricorn': 10, 'Aquarius': 11, 'Pisces': 12
                                        };

                                        // Build houses with planets
                                        const houses = {};
                                        for (let i = 1; i <= 12; i++) {
                                            houses[i] = { signNumber: i, planets: [], lord: '' };
                                        }

                                        // Add Lagna/Ascendant
                                        if (matchChart.ascendant) {
                                            const lagnaSign = signToNum[matchChart.ascendant.name] || 1;
                                            houses[lagnaSign].planets.push('Lagna');
                                        }

                                        // Add planets to their signs
                                        Object.entries(matchChart.planets).forEach(([planet, data]) => {
                                            const signNum = signToNum[data.sign];
                                            if (signNum && houses[signNum]) {
                                                houses[signNum].planets.push(planet);
                                            }
                                        });

                                        return { houses };
                                    })()}
                                    planetsData={matchChart.planets}
                                    style={{ width: '280px' }}
                                />
                            </Box>

                            <Box sx={{
                                border: '2px solid #7C3AED',
                                borderRadius: 2,
                                p: 1,
                                bgcolor: '#fff',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                            }}>
                                <Typography variant="caption" fontWeight="bold" sx={{ display: 'block', textAlign: 'center', mb: 1, color: '#5B21B6' }}>
                                    🔮 நவாம்ச கட்டம் (NAVAMSA)
                                </Typography>
                                <RasiChart
                                    data={matchChart}
                                    planetsData={matchChart.planets}
                                    chartType="navamsa"
                                    style={{ width: '280px' }}
                                />
                            </Box>
                        </Box>

                        {/* Lagna Info */}
                        <Box sx={{ mt: 2, p: 1.5, bgcolor: '#ecfdf5', borderRadius: 1, border: '1px solid #059669' }}>
                            <Typography variant="body2" fontWeight="bold">
                                🏠 லக்னம்: {matchChart.ascendant?.tamil} ({matchChart.ascendant?.name}) |
                                ⭐ நட்சத்திரம்: {matchChart.ascendant?.nakshatra?.tamil} |
                                அதிபதி: {matchChart.ascendant?.nakshatra?.lordTamil || matchChart.ascendant?.nakshatra?.lord || '-'}
                            </Typography>
                        </Box>
                    </DialogContent>
                </Dialog>
            )}

            {/* RULE ANIMATION POPUP */}
            <RuleApplyingDialog open={ruleDialogOpen} completedRules={completedRules} />

        </Dialog>
    );
};

const PlayerMobileCard = ({ player, matchChart, isSelected, onSelect, onEdit, onViewChart, hideHeader = false }) => {
    const [expanded, setExpanded] = useState(false);

    // Summary info
    const chart = player.birthChart?.data || player.birthChart;
    const rasi = chart?.moonSign?.english || chart?.planets?.Moon?.sign || '-';

    // Prediction Logic
    const playerPredictions = useSelector(state => state.predictions.playerPredictions);
    const res = playerPredictions[player?.id] || playerPredictions[player?._id];

    let batResult = res?.bat || null;
    let bowlResult = res?.bowl || null;
    if (!batResult && matchChart && chart && isSelected) {
        batResult = runPrediction({ ...chart, role: player.role }, matchChart.data || matchChart, "BAT");
    }
    if (!bowlResult && matchChart && chart && isSelected) {
        bowlResult = runPrediction({ ...chart, role: player.role }, matchChart.data || matchChart, "BOWL");
    }

    return (
        <Card sx={{
            mb: 2,
            borderRadius: 2,
            bgcolor: isSelected ? 'rgba(16, 185, 129, 0.05)' : (hideHeader ? 'rgba(255,255,255,0.05)' : 'white'),
            border: isSelected ? '1px solid #10B981' : (hideHeader ? '1px solid rgba(255,255,255,0.1)' : 'none'),
            boxShadow: hideHeader ? 'none' : 1
        }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                    {/* Checkbox */}
                    <Checkbox
                        checked={isSelected}
                        onClick={(e) => { e.stopPropagation(); onSelect(player.id); }}
                        size="small"
                        sx={{ p: 0 }}
                    />

                    {/* Avatar */}
                    <Avatar
                        src={player.profile}
                        sx={{
                            width: 48, height: 48,
                            bgcolor: hideHeader ? visionPro.primary : '#10B981',
                            fontSize: '1.2rem',
                            border: '2px solid rgba(16, 185, 129, 0.2)'
                        }}
                    >
                        {player.name ? player.name[0] : '?'}
                    </Avatar>

                    {/* Info */}
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <Box>
                                <Typography variant="subtitle1" fontWeight="bold" noWrap>
                                    {player.name} {getFlag(player)}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" display="block" noWrap>
                                    {player.birthPlace || 'Unknown'}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {player.dob} | {player.birthTime}
                                </Typography>
                            </Box>
                            <IconButton
                                size="small"
                                onClick={() => setExpanded(!expanded)}
                                sx={{
                                    transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                                    transition: 'transform 0.2s',
                                    color: visionPro.primary
                                }}
                            >
                                <KeyboardArrowDownIcon />
                            </IconButton>
                        </Box>
                    </Box>
                </Box>

                {/* Actions Row */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                            size="small"
                            startIcon={<span style={{ fontSize: 14 }}>✏️</span>}
                            onClick={() => onEdit(player)}
                            sx={{ color: 'text.secondary', fontSize: '0.75rem', minWidth: 0 }}
                        >
                            Edit
                        </Button>
                        <Button
                            size="small"
                            startIcon={<GridOnIcon sx={{ fontSize: 16 }} />}
                            onClick={() => onViewChart(player)}
                            sx={{ color: visionPro.primary, fontSize: '0.75rem', minWidth: 0 }}
                        >
                            Chart
                        </Button>
                    </Box>

                    {/* Prediction / Rasi Chip */}
                    {matchChart && isSelected ? (
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <Chip label={`Bat:${batResult?.score || 0}`} size="small" color={batResult?.score > 0 ? "success" : "default"} variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
                            <Chip label={`Bowl:${bowlResult?.score || 0}`} size="small" color={bowlResult?.score > 0 ? "success" : "default"} variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
                        </Box>
                    ) : (
                        <Chip
                            label={`Rasi: ${rasi}`}
                            size="small"
                            color={rasi !== '-' ? "primary" : "default"}
                            variant={rasi !== '-' ? "outlined" : "filled"}
                            sx={{ height: 24, fontSize: '0.7rem' }}
                        />
                    )}
                </Box>

                {/* Expanded Details */}
                <Collapse in={expanded} timeout="auto" unmountOnExit>
                    <Box sx={{ mt: 2 }}>
                        <PlayerDetailPanel player={player} matchChart={matchChart} hideHeader={hideHeader} />
                    </Box>
                </Collapse>
            </CardContent>
        </Card>
    );
};

const UserDashboard = ({ hideHeader = false, initialAnalysisMatch = null, onAnalysisMatchConsumed = null }) => {
    const { logout, token, user } = useContext(AuthContext);
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const dispatch = useDispatch();
    const players = useSelector(state => state.players.list);

    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(25);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [totalPlayers, setTotalPlayers] = useState(0);
    const [selectedPlayerIds, setSelectedPlayerIds] = useState([]);

    // Groups State
    const [groups, setGroups] = useState([]);
    const [showTeams, setShowTeams] = useState(false);

    // Prediction State
    const [showPrediction, setShowPrediction] = useState(false);
    const [matchChart, setMatchChart] = useState(null);
    const [chartPopupOpen, setChartPopupOpen] = useState(false);
    const [chartPopupPlayer, setChartPopupPlayer] = useState(null);
    const [matchWizardOpen, setMatchWizardOpen] = useState(false);
    const dashboardPredictionRef = useRef(null);

    // --- LIFTED MATCH & SAVE PREDICTION STATE ---
    const [teamA, setTeamA] = useState(null);
    const [teamB, setTeamB] = useState(null);
    const [saveDialogOpen, setSaveDialogOpen] = useState(false);
    const [predictionWinner, setPredictionWinner] = useState('');
    const [savingPrediction, setSavingPrediction] = useState(false);
    const [leagues, setLeagues] = useState([]);
    const [selectedLeagueId, setSelectedLeagueId] = useState('');

    const handleOpenSaveDialog = () => {
        if (selectedPlayerIds.length === 0) {
            alert("Please select at least one Star Player to save.");
            return;
        }
        setSaveDialogOpen(true);
    };

    const handleSavePrediction = async () => {
        if (!predictionWinner) return;
        setSavingPrediction(true);
        try {
            const authToken = token || localStorage.getItem('token');
            const config = { headers: { 'x-auth-token': authToken } };

            // Get Star Player Names from the existing players list
            const starPlayerNames = selectedPlayerIds.map(id => {
                const p = players.find(pl => pl.id === id);
                return p ? p.name : id;
            });

            const payload = {
                matchDate: new Date().toISOString().split('T')[0], // Fallback if matchDetails not in scope
                teamA: groups.find(g => g._id === teamA)?.name || 'Team A',
                teamB: groups.find(g => g._id === teamB)?.name || 'Team B',
                predictedWinner: predictionWinner,
                starPlayers: starPlayerNames,
                leagueId: selectedLeagueId || null
            };

            await axios.post(`${baseUrl}/api/user-predictions/save`, payload, config);
            alert("Prediction Saved Successfully!");
            setSaveDialogOpen(false);
        } catch (err) {
            console.error(err);
            alert(err.response?.data?.msg || "Failed to save prediction.");
        } finally {
            setSavingPrediction(false);
        }
    };

    // View State - Controls which view is shown (home, players, prediction)
    const [currentView, setCurrentView] = useState('home');

    // Selection Handlers
    const handleSelectAllClick = (event) => {
        if (event.target.checked) {
            const newSelecteds = players.map((n) => n.id);
            setSelectedPlayerIds(newSelecteds);
            return;
        }
        setSelectedPlayerIds([]);
    };

    const handleSelectClick = (id) => {
        const selectedIndex = selectedPlayerIds.indexOf(id);
        let newSelected = [];

        if (selectedIndex === -1) {
            newSelected = newSelected.concat(selectedPlayerIds, id);
        } else if (selectedIndex === 0) {
            newSelected = newSelected.concat(selectedPlayerIds.slice(1));
        } else if (selectedIndex === selectedPlayerIds.length - 1) {
            newSelected = newSelected.concat(selectedPlayerIds.slice(0, -1));
        } else if (selectedIndex > 0) {
            newSelected = newSelected.concat(
                selectedPlayerIds.slice(0, selectedIndex),
                selectedPlayerIds.slice(selectedIndex + 1),
            );
        }
        setSelectedPlayerIds(newSelected);
    };

    const isSelected = (id) => selectedPlayerIds.indexOf(id) !== -1;

    // --- EDIT PLAYER LOGIC ---
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [editingPlayer, setEditingPlayer] = useState(null);
    const [editForm, setEditForm] = useState({});
    // State for popup tab (0=Chart, 1=Planets, 2=Panchangam)
    const [chartPopupTab, setChartPopupTab] = useState(0);

    const handleEditClick = (player) => {
        setEditingPlayer(player);
        setEditForm({
            name: player.name || '',
            profile: player.profile || '',
            dob: player.dob || '',
            birthTime: player.birthTime || '',
            birthPlace: player.birthPlace || '',
            timezone: player.timezone || '',
            // Flatten birthChart helper fields if needed, but usually we just allow editing raw text if complex,
            // OR simpler fields. User asked for DOB, Place, Time...
            // Assuming DOB is string for now as per display.
            // Ideally we'd validte dates.
        });
        setEditDialogOpen(true);
    };

    const handleEditClose = () => {
        setEditDialogOpen(false);
        setEditingPlayer(null);
    };

    const handleSavePlayer = async () => {
        try {
            const authToken = token || localStorage.getItem('token');
            // Optimistic update or wait? Wait.

            const targetId = editingPlayer.id || editingPlayer._id;
            await axios.put(`${baseUrl}/api/players/${targetId}`, editForm, {
                headers: { 'x-auth-token': authToken }
            });

            // Refresh list (or update locally)
            dispatch(setPlayers(players.map(p => (p.id || p._id) === targetId ? { ...p, ...editForm } : p)));
            setEditDialogOpen(false);
            // Optionally show success snackbar
        } catch (err) {
            console.error("Update failed", err);
            alert("Failed to update player");
        }
    };

    const baseUrl = import.meta.env.VITE_BACKEND_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? '' : 'http://localhost:5001');



    useEffect(() => {
        if (initialAnalysisMatch && Array.isArray(groups) && groups.length > 0) {
            setMatchWizardOpen(true);
        }
    }, [initialAnalysisMatch, groups]);

    // Fetch Data (Players & Groups)
    useEffect(() => {
        const incrementView = async () => {
            try {
                await axios.post(`${baseUrl}/api/auth/increment-view`);
            } catch (e) { console.error("Could not increment view", e); }
        };
        incrementView();

        const fetchData = async () => {
            try {
                // Use token from Context first, then localStorage
                const authToken = token || localStorage.getItem('token');
                if (!authToken) {
                    setLoading(false);
                    return;
                }

                // 1. Fetch Players
                const searchParam = debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : '';
                const res = await axios.get(`${baseUrl}/api/players?page=${page + 1}&limit=${rowsPerPage}${searchParam}`, {
                    headers: { 'x-auth-token': authToken }
                });

                // Handle new paginated response structure robustly
                const playersData = (res.data && Array.isArray(res.data.players))
                    ? res.data.players
                    : (Array.isArray(res.data) ? res.data : []);

                dispatch(setPlayers(playersData));

                if (res.data && res.data.totalPlayers) {
                    setTotalPlayers(res.data.totalPlayers);
                }

                // 2. Fetch Groups (Teams)
                const groupRes = await axios.get(`${baseUrl}/api/groups`, {
                    headers: { 'x-auth-token': authToken }
                });
                setGroups(Array.isArray(groupRes.data) ? groupRes.data : []);

                // 3. Fetch Leagues
                const leagueRes = await axios.get(`${baseUrl}/api/leagues`, {
                    headers: { 'x-auth-token': authToken }
                });
                setLeagues(Array.isArray(leagueRes.data) ? leagueRes.data : []);

            } catch (err) {
                console.error("Load Error", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [token, baseUrl, page, rowsPerPage, debouncedSearch]);

    // Debounce search term (400ms delay)
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm);
            setPage(0); // Reset to first page on new search
        }, 400);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // ===== HOME PAGE COMPONENT WITH QUICK ACTIONS =====
    const HomePage = () => {
        const quickActions = [
            {
                id: 'prediction',
                title: 'Prediction Wizard',
                desc: 'Start match prediction',
                icon: '🏏',
                color: '#FF6F00',
                isPrimary: true // Prominent CTA
            },
            {
                id: 'players',
                title: 'All Players',
                desc: `${players.length} players available`,
                icon: '👥',
                color: '#FFC107'
            },
            {
                id: 'teams',
                title: 'Teams',
                desc: `${groups.length} teams created`,
                icon: '🏟️',
                color: '#FF9800'
            },
            {
                id: 'captainAstro',
                title: 'Captain Astro',
                desc: 'Tara Balam & History',
                icon: '👑',
                color: '#7928CA'
            },
            {
                id: 'leagues',
                title: 'Leagues',
                desc: `${leagues.length} leagues`,
                icon: '🏆',
                color: '#E65100'
            },
        ];

        if (user?.role === 'superadmin') {
            quickActions.push({
                id: 'admin',
                title: 'Admin Panel',
                desc: 'Manage expert predictions',
                icon: '🛠️',
                color: '#d32f2f'
            });
        }

        return (
            <Box sx={{ px: 2, py: 3 }}>
                {/* Welcome Header */}
                <Box sx={{ textAlign: 'center', mb: 4 }}>
                    <Typography variant="h5" fontWeight="900" sx={{ color: visionPro.text, mb: 1 }}>
                        🏏 Cricket Astro Prediction
                    </Typography>
                    <Typography variant="body2" sx={{ color: visionPro.textSecondary }}>
                        Select an action to get started
                    </Typography>
                </Box>

                {/* PROMINENT PREDICTION WIZARD BUTTON */}
                <Paper
                    elevation={0}
                    onClick={() => setMatchWizardOpen(true)}
                    sx={{
                        p: 3,
                        mb: 3,
                        borderRadius: '20px',
                        background: visionPro.gradientPrimary,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        boxShadow: '0 8px 24px rgba(255, 111, 0, 0.35)',
                        transition: 'all 0.2s ease',
                        '&:active': { transform: 'scale(0.98)', opacity: 0.9 }
                    }}
                >
                    <Box sx={{
                        width: 60, height: 60,
                        borderRadius: '50%',
                        bgcolor: 'rgba(255,255,255,0.25)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '1.8rem'
                    }}>
                        🏏
                    </Box>
                    <Box sx={{ flexGrow: 1 }}>
                        <Typography variant="h6" fontWeight="900" sx={{ color: 'white' }}>
                            Start Prediction Wizard
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                            Predict match outcomes with astrology
                        </Typography>
                    </Box>
                    <Box sx={{ fontSize: '1.5rem', color: 'white' }}>→</Box>
                </Paper>

                {/* QUICK ACTION CARDS - Equal Size Grid */}
                <Grid container spacing={2} sx={{ mb: 3 }}>
                    {quickActions.filter(a => !a.isPrimary).map(action => (
                        <Grid item xs={6} key={action.id}>
                            <Paper
                                elevation={0}
                                onClick={() => setCurrentView(action.id)}
                                sx={{
                                    p: 2,
                                    height: '140px', // Fixed height for equal sizes
                                    borderRadius: '16px',
                                    bgcolor: visionPro.paper,
                                    border: `1px solid ${visionPro.border}`,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                                    transition: 'all 0.2s ease',
                                    '&:active': { transform: 'scale(0.97)', opacity: 0.9 }
                                }}
                            >
                                <Box sx={{
                                    width: 56, height: 56,
                                    borderRadius: '16px',
                                    bgcolor: `${action.color}20`,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '1.8rem',
                                    mb: 1.5
                                }}>
                                    {action.icon}
                                </Box>
                                <Typography variant="body2" fontWeight="bold" sx={{ color: visionPro.text, textAlign: 'center' }}>
                                    {action.title}
                                </Typography>
                                <Typography variant="caption" sx={{ color: visionPro.textSecondary, textAlign: 'center' }}>
                                    {action.desc}
                                </Typography>
                            </Paper>
                        </Grid>
                    ))}
                </Grid>

                {/* STATS SUMMARY */}
                <Paper
                    elevation={0}
                    sx={{
                        mt: 3,
                        p: 2,
                        borderRadius: '16px',
                        bgcolor: visionPro.paper,
                        border: `1px solid ${visionPro.border}`
                    }}
                >
                    <Typography variant="caption" fontWeight="bold" sx={{ color: visionPro.textSecondary, mb: 1.5, display: 'block' }}>
                        📊 Quick Stats
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-around' }}>
                        <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="h5" fontWeight="900" sx={{ color: '#FF6F00' }}>{players.length}</Typography>
                            <Typography variant="caption" sx={{ color: visionPro.textSecondary }}>Players</Typography>
                        </Box>
                        <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="h5" fontWeight="900" sx={{ color: '#FFC107' }}>{groups.length}</Typography>
                            <Typography variant="caption" sx={{ color: visionPro.textSecondary }}>Teams</Typography>
                        </Box>
                    </Box>
                </Paper>
            </Box>
        );
    };

    // Render Teams Section
    const renderTeams = () => (
        <Paper sx={{
            p: 2,
            mb: 4,
            borderRadius: '24px',
            bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : visionPro.paper,
            backdropFilter: 'blur(20px)',
            border: `1px solid ${hideHeader ? 'rgba(255, 255, 255, 0.1)' : visionPro.border}`,
            boxShadow: hideHeader ? 'none' : '0 10px 30px rgba(0, 0, 0, 0.3)'
        }} elevation={0}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" sx={{ color: hideHeader ? visionPro.secondary : visionPro.primary, fontWeight: 800, display: 'flex', alignItems: 'center' }}>
                    <span className="mr-2">🏏</span>
                    Active Teams ({groups.length})
                </Typography>
                <Box>
                    <Button
                        variant="contained"
                        size="small"
                        onClick={() => setMatchWizardOpen(true)}
                        sx={{
                            mr: 2,
                            bgcolor: visionPro.primary,
                            color: '#fff',
                            '&:hover': { bgcolor: '#047857' },
                            borderRadius: '10px',
                            fontWeight: 'bold',
                            textTransform: 'none'
                        }}
                        startIcon={<SportsCricketIcon />}
                    >
                        Start Prediction Wizard
                    </Button>
                    <Button
                        variant="outlined"
                        size="small"
                        onClick={() => setShowTeams(!showTeams)}
                        sx={{
                            color: visionPro.primary,
                            borderColor: visionPro.primary,
                            fontWeight: 'bold',
                            '&:hover': {
                                borderColor: '#047857',
                                bgcolor: 'rgba(5, 150, 105, 0.05)'
                            }
                        }}
                    >
                        {showTeams ? "Hide Teams" : "Expand All"}
                    </Button>
                </Box>
            </Box>

            <Collapse in={showTeams}>
                <Grid container spacing={2}>
                    {groups.map(group => (
                        <Grid item xs={12} sm={6} md={4} key={group._id}>
                            <Card variant="outlined" sx={{
                                borderRadius: '16px',
                                bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.3)',
                                borderColor: hideHeader ? 'rgba(255, 255, 255, 0.1)' : visionPro.border,
                                transition: 'all 0.3s ease',
                                '&:hover': {
                                    borderColor: hideHeader ? visionPro.primary : visionPro.primary,
                                    transform: 'translateY(-4px)',
                                    boxShadow: '0 4px 20px rgba(0,0,0,0.5)'
                                }
                            }}>
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight="bold">{group.name}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {group.players.length} Players
                                    </Typography>
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                                        {group.players.slice(0, 5).map(p => (
                                            <Chip key={p._id} label={p.name} size="small" sx={{ fontSize: '0.7rem' }} />
                                        ))}
                                        {group.players.length > 5 && <Chip label={`+${group.players.length - 5}`} size="small" variant="outlined" />}
                                    </Box>
                                </CardContent>
                            </Card>
                        </Grid>
                    ))}
                    {groups.length === 0 && (
                        <Grid item xs={12}>
                            <Typography color="text.secondary" align="center">No teams created yet.</Typography>
                        </Grid>
                    )}
                </Grid>
            </Collapse>
        </Paper>
    );

    // Handle Match Prediction Result
    const handlePredictionReady = (chartData, details) => {
        setMatchChart(chartData);
        if (chartData) {
            dispatch(setReduxMatchChart(chartData));
            if (players && players.length > 0) {
                dispatch(calculatePredictions({
                    players,
                    matchChart: chartData,
                    matchStartTime: details?.time || '19:30'
                }));
            }
        }
    };

    // Auto-calculate predictions when players list or match chart updates
    useEffect(() => {
        if (matchChart && players && players.length > 0) {
            dispatch(calculatePredictions({
                players,
                matchChart,
                matchStartTime: '19:30'
            }));
        }
    }, [players, matchChart, dispatch]);

    // Filter Logic
    const filteredPlayers = useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase().trim();
        if (!lowerSearch) return players;

        return (players || []).filter(p => {
            const name = p.name || '';
            const englishName = p.englishName || '';
            const birthPlace = p.birthPlace || '';
            const role = p.role || '';
            const group = p.group || '';

            const basicMatch = name.toLowerCase().includes(lowerSearch) ||
                englishName.toLowerCase().includes(lowerSearch) ||
                birthPlace.toLowerCase().includes(lowerSearch) ||
                role.toLowerCase().includes(lowerSearch) ||
                group.toLowerCase().includes(lowerSearch);

            // Deep search into chart data if exists
            let chartMatch = false;
            const chart = p.birthChart?.data || p.birthChart;
            if (chart) {
                const rasiEng = chart.moonSign?.english?.toLowerCase();
                const rasiTam = chart.moonSign?.tamil?.toLowerCase();
                const nak = chart.moonNakshatra?.name?.toLowerCase();

                if (rasiEng?.includes(lowerSearch) || rasiTam?.includes(lowerSearch) || nak?.includes(lowerSearch)) {
                    chartMatch = true;
                }
            }

            return basicMatch || chartMatch;
        });
    }, [searchTerm, players]);

    const paginatedPlayers = debouncedSearch ? filteredPlayers : players; // When searching, server handles filtering

    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleChangeRowsPerPage = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    return (
        <Box sx={{
            minHeight: '100vh',
            bgcolor: hideHeader ? 'transparent' : visionPro.background,
            color: hideHeader ? '#fff' : visionPro.text,
            backgroundImage: hideHeader
                ? 'none'
                : `radial-gradient(circle at 50% 50%, rgba(255, 193, 7, 0.05) 0%, transparent 50%), radial-gradient(circle at 10% 10%, rgba(255, 152, 0, 0.05) 0%, transparent 40%)`,
        }}>
            {/* Header */}
            {!hideHeader && (
                <AppBar position="sticky" sx={{
                    bgcolor: visionPro.secondary,
                    backgroundImage: visionPro.gradientPrimary,
                    backdropFilter: 'blur(10px)',
                    borderBottom: `1px solid ${visionPro.border}`,
                    boxShadow: '0 4px 20px rgba(255, 111, 0, 0.25)',
                    zIndex: 1100
                }}>
                    <Toolbar sx={{ justifyContent: 'space-between' }}>
                        {/* Left Side Logo */}
                        <Box sx={{
                            display: 'flex',
                            alignItems: 'center',
                            color: 'white',
                            gap: 2
                        }}>
                            <img
                                src="/logo.png"
                                alt="S&B Entertainment"
                                style={{
                                    objectFit: 'contain',
                                    height: '50px',
                                    width: '50px',
                                    borderRadius: '50%',
                                    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))'
                                }}
                                className="header-logo"
                            />
                            <h2 style={{ color: 'white', margin: 0, fontSize: '1.5rem' }}><b>S&B Astro</b></h2>
                        </Box>

                        {/* Logout Button */}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Button
                                variant="outlined"
                                onClick={() => navigate('/my-predictions')}
                                sx={{
                                    borderRadius: '20px',
                                    textTransform: 'none',
                                    fontWeight: 'bold',
                                    borderColor: 'rgba(255,255,255,0.7)',
                                    color: 'white',
                                    '&:hover': {
                                        borderColor: 'white',
                                        bgcolor: 'rgba(255,255,255,0.1)'
                                    }
                                }}
                            >
                                My Predictions
                            </Button>
                            <Button
                                variant="contained"
                                color="secondary"
                                onClick={handleOpenSaveDialog}
                                disabled={selectedPlayerIds.length === 0}
                                startIcon={<EmojiEventsIcon />}
                                sx={{ mr: 1, borderRadius: '20px', textTransform: 'none', fontWeight: 'bold' }}
                            >
                                Save Prediction ({selectedPlayers.length})
                            </Button>
                            <Button
                                variant="contained"
                                startIcon={<ExitToAppIcon />}
                                onClick={logout}
                                sx={{
                                    borderRadius: '12px',
                                    bgcolor: 'rgba(255, 255, 255, 0.2)',
                                    backgroundImage: 'linear-gradient(rgba(255,255,255,0.1), rgba(255,255,255,0))',
                                    color: '#fff',
                                    fontWeight: 'bold',
                                    '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.3)' },
                                    border: '1px solid rgba(255, 255, 255, 0.3)',
                                    backdropFilter: 'blur(5px)',
                                    // Hide text on mobile, show icon only
                                    '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 } },
                                    minWidth: { xs: 40, sm: 'auto' },
                                    px: { xs: 1, sm: 2 }
                                }}
                            >
                                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Logout</Box>
                            </Button>
                        </Box>
                    </Toolbar>
                </AppBar>
            )}

            <Container maxWidth="xl" sx={{ mt: hideHeader ? 4 : 0, pb: 8 }}>

                {/* CONDITIONAL VIEW RENDERING */}
                {currentView === 'home' ? (
                    <HomePage />
                ) : (
                    <>
                        {/* BACK BUTTON HEADER */}
                        <Box sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2,
                            mb: 3,
                            pt: 2
                        }}>
                            <Button
                                variant="text"
                                onClick={() => setCurrentView('home')}
                                sx={{
                                    color: visionPro.secondary,
                                    fontWeight: 'bold',
                                    '&:hover': { bgcolor: 'rgba(255, 111, 0, 0.08)' }
                                }}
                            >
                                ← Back
                            </Button>
                            <Typography variant="h6" fontWeight="bold" sx={{ color: visionPro.text }}>
                                {currentView === 'players' ? '👥 All Players' : currentView === 'teams' ? '🏟️ Teams' : currentView === 'leagues' ? '🏆 Leagues' : ''}
                            </Typography>
                        </Box>

                        {/* TEAMS VIEW */}
                        {currentView === 'teams' && renderTeams()}

                        {/* PLAYERS VIEW - Search Bar + Player Table */}
                        {currentView === 'players' && (
                            <>
                                {/* Search Bar */}
                                <Paper sx={{
                                    p: 2,
                                    mb: 4,
                                    borderRadius: '24px',
                                    bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : visionPro.paper,
                                    backdropFilter: 'blur(20px)',
                                    border: `1px solid ${hideHeader ? 'rgba(255, 255, 255, 0.1)' : visionPro.border}`,
                                    boxShadow: hideHeader ? 'none' : '0 10px 30px rgba(0, 0, 0, 0.08)'
                                }} elevation={0}>
                                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                                        {/* Selection Info */}
                                        {selectedPlayerIds.length > 0 && (
                                            <Chip label={`${selectedPlayerIds.length} Selected`} color="primary" onDelete={() => setSelectedPlayerIds([])} />
                                        )}
                                        <TextField
                                            fullWidth
                                            variant="outlined"
                                            placeholder="Search by Name, City, ID, Rasi, or Nakshatra..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            InputProps={{
                                                startAdornment: (
                                                    <InputAdornment position="start">
                                                        <SearchIcon sx={{ color: hideHeader ? '#718096' : visionPro.primary }} />
                                                    </InputAdornment>
                                                ),
                                                sx: {
                                                    borderRadius: '16px',
                                                    bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : visionPro.background,
                                                    color: visionPro.text,
                                                    '& fieldset': { borderColor: visionPro.border },
                                                    '&:hover fieldset': { borderColor: visionPro.primary },
                                                    '&.Mui-focused fieldset': { borderColor: visionPro.primary },
                                                }
                                            }}
                                        />
                                        <Button
                                            variant="contained"
                                            disabled={!showPrediction && selectedPlayerIds.length === 0}
                                            startIcon={<SportsCricketIcon />}
                                            onClick={() => {
                                                setShowPrediction(!showPrediction);
                                                if (showPrediction) setMatchChart(null);
                                            }}
                                            sx={{
                                                borderRadius: '12px',
                                                textTransform: 'none',
                                                px: 3,
                                                fontWeight: '900',
                                                color: '#fff',
                                                bgcolor: visionPro.secondary,
                                                '&:hover': {
                                                    bgcolor: '#E65100',
                                                    transform: 'scale(1.02)'
                                                },
                                                '&:active': { transform: 'scale(0.98)' },
                                                transition: 'all 0.2s ease',
                                                boxShadow: '0 4px 12px rgba(255, 111, 0, 0.35)'
                                            }}
                                        >
                                            {showPrediction ? "Close Prediction" : "Predict Match"}
                                        </Button>
                                    </Box>
                                </Paper>

                                {/* Match Prediction Control */}
                                <Collapse in={showPrediction}>
                                    <MatchPredictionControl ref={dashboardPredictionRef} onPredictionComplete={handlePredictionReady} token={token} />
                                </Collapse>

                                {/* Content Area - Player Table */}
                                <Paper sx={{
                                    borderRadius: 2,
                                    overflow: 'hidden',
                                    boxShadow: hideHeader ? 'none' : 2,
                                    bgcolor: hideHeader ? 'rgba(255, 255, 255, 0.05)' : 'white',
                                    backdropFilter: hideHeader ? 'blur(10px)' : 'none',
                                    border: hideHeader ? '1px solid rgba(255, 255, 255, 0.1)' : 'none'
                                }}>
                                    {loading ? (
                                        <Box sx={{ p: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                            <CircularProgress size={40} thickness={4} />
                                            <Typography variant="body2" color="text.secondary">Loading Astronomy Data...</Typography>
                                        </Box>
                                    ) : (
                                        <>
                                            {isMobile ? (
                                                <Box sx={{
                                                    p: 2,
                                                    bgcolor: hideHeader ? 'transparent' : '#f8fafc',
                                                    maxHeight: 'calc(100vh - 350px)',
                                                    overflowY: 'auto'
                                                }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, justifyContent: 'space-between' }}>
                                                        <Typography variant="subtitle2" color="text.secondary">
                                                            {paginatedPlayers.length} Players Found
                                                        </Typography>
                                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                            <Checkbox
                                                                checked={players.length > 0 && selectedPlayerIds.length === players.length}
                                                                indeterminate={selectedPlayerIds.length > 0 && selectedPlayerIds.length < players.length}
                                                                onChange={handleSelectAllClick}
                                                                size="small"
                                                            />
                                                            <Typography variant="caption" fontWeight="bold">Select All</Typography>
                                                        </Box>
                                                    </Box>

                                                    {paginatedPlayers.length > 0 ? (
                                                        paginatedPlayers.map(player => (
                                                            <PlayerMobileCard
                                                                key={player._id || player.id}
                                                                player={player}
                                                                matchChart={matchChart}
                                                                isSelected={isSelected(player.id)}
                                                                onSelect={handleSelectClick}
                                                                onEdit={handleEditClick}
                                                                onViewChart={(p) => {
                                                                    setChartPopupPlayer(p);
                                                                    setChartPopupOpen(true);
                                                                }}
                                                                hideHeader={hideHeader}
                                                            />
                                                        ))
                                                    ) : (
                                                        <Typography align="center" color="text.secondary" sx={{ py: 4 }}>
                                                            No players found
                                                        </Typography>
                                                    )}
                                                </Box>
                                            ) : (
                                                <TableContainer sx={{ maxHeight: 'calc(100vh - 450px)', overflow: 'auto' }}>
                                                    <Table stickyHeader>
                                                        <TableHead>
                                                            <TableRow>
                                                                <TableCell padding="checkbox" sx={{ bgcolor: visionPro.accent, borderBottom: `1px solid ${visionPro.border}` }}>
                                                                    <Checkbox
                                                                        color="primary"
                                                                        indeterminate={selectedPlayerIds.length > 0 && selectedPlayerIds.length < players.length}
                                                                        checked={players.length > 0 && selectedPlayerIds.length === players.length}
                                                                        onChange={handleSelectAllClick}
                                                                        inputProps={{
                                                                            'aria-label': 'select all players',
                                                                        }}
                                                                    />
                                                                </TableCell>
                                                                <TableCell width="50" sx={{ bgcolor: visionPro.accent, color: visionPro.text, borderBottom: `1px solid ${visionPro.border}` }} />
                                                                <TableCell sx={{ bgcolor: visionPro.accent, color: visionPro.text, fontWeight: 'bold', borderBottom: `1px solid ${visionPro.border}` }}>PLAYER PROFILE</TableCell>
                                                                <TableCell sx={{ bgcolor: visionPro.accent, color: visionPro.text, fontWeight: 'bold', borderBottom: `1px solid ${visionPro.border}` }}>BIRTH PLACE</TableCell>
                                                                <TableCell sx={{ bgcolor: visionPro.accent, color: visionPro.text, fontWeight: 'bold', borderBottom: `1px solid ${visionPro.border}` }}>TIMEZONE</TableCell>
                                                                <TableCell sx={{ bgcolor: visionPro.accent, color: visionPro.text, fontWeight: 'bold', borderBottom: `1px solid ${visionPro.border}` }}>
                                                                    {matchChart ? "PREDICTION RESULT (BAT / BOWL)" : "CHART SUMMARY"}
                                                                </TableCell>
                                                            </TableRow>
                                                        </TableHead>
                                                        <TableBody>
                                                            {paginatedPlayers.length > 0 ? (
                                                                paginatedPlayers.map((player) => {
                                                                    const isItemSelected = isSelected(player.id);
                                                                    return (
                                                                        <PlayerRow
                                                                            key={player._id || player.id}
                                                                            player={player}
                                                                            matchChart={matchChart}
                                                                            isSelected={isItemSelected}
                                                                            onSelect={handleSelectClick}
                                                                            onEdit={handleEditClick}
                                                                            onViewChart={(p, tabIndex = 0) => {
                                                                                setChartPopupPlayer(p);
                                                                                setChartPopupTab(tabIndex);
                                                                                setChartPopupOpen(true);
                                                                            }}
                                                                            hideHeader={hideHeader}
                                                                        />
                                                                    );
                                                                })
                                                            ) : (
                                                                <TableRow>
                                                                    <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                                                                        <Typography color="text.secondary">No players found matching "{searchTerm}"</Typography>
                                                                    </TableCell>
                                                                </TableRow>
                                                            )}
                                                        </TableBody>
                                                    </Table>
                                                </TableContainer>
                                            )}
                                            <TablePagination
                                                rowsPerPageOptions={[11, 25, 50, 100]}
                                                component="div"
                                                count={totalPlayers}
                                                rowsPerPage={rowsPerPage}
                                                page={page}
                                                onPageChange={handleChangePage}
                                                onRowsPerPageChange={handleChangeRowsPerPage}
                                            />
                                        </>
                                    )}
                                </Paper>
                            </>
                        )}

                        {/* LEAGUES VIEW */}
                        {currentView === 'leagues' && (
                            <Paper sx={{ borderRadius: 2, p: 2, bgcolor: hideHeader ? 'rgba(255,255,255,0.05)' : 'white' }}>
                                <LeagueManager onLeagueCreated={(newLeague) => setLeagues([newLeague, ...leagues])} />
                            </Paper>
                        )}

                        {/* ADMIN VIEW */}
                        {currentView === 'admin' && user?.role === 'superadmin' && (
                            <Paper sx={{ borderRadius: 2, p: 2, bgcolor: hideHeader ? 'rgba(255,255,255,0.05)' : 'white' }}>
                                <AdminPredictionManager />
                            </Paper>
                        )}

                        {/* CAPTAIN MATCH ASTRO VIEW */}
                        {currentView === 'captainAstro' && (
                            <Paper sx={{ borderRadius: 2, p: { xs: 1, sm: 2 }, bgcolor: hideHeader ? 'transparent' : 'white', boxShadow: 'none' }}>
                                <CaptainMatchAstro />
                            </Paper>
                        )}
                    </>
                )}

                {/* POPUPS */}
                <ChartPopup
                    open={chartPopupOpen}
                    onClose={() => setChartPopupOpen(false)}
                    player={chartPopupPlayer}
                    matchChart={matchChart}
                    initialTab={chartPopupTab}
                    hideHeader={hideHeader}
                />
                {(groups && Array.isArray(groups) && groups.length > 0) && (
                    <ErrorBoundary name="MatchWizardDialog">
                        <MatchWizardDialog
                            open={matchWizardOpen}
                            onClose={() => setMatchWizardOpen(false)}
                            groups={groups}
                            setGroups={setGroups}
                            token={token}
                            hideHeader={hideHeader}
                            teamA={teamA}
                            setTeamA={setTeamA}
                            teamB={teamB}
                            setTeamB={setTeamB}
                            selectedPlayers={selectedPlayerIds}
                            setSelectedPlayers={setSelectedPlayerIds}
                            onSave={handleOpenSaveDialog}
                            initialAnalysisMatch={initialAnalysisMatch}
                            onAnalysisMatchConsumed={onAnalysisMatchConsumed}
                            onOpenPlayerChart={(player, activeMatchChart, tabIdx = 0) => {
                                if (activeMatchChart) setMatchChart(activeMatchChart);
                                setChartPopupPlayer(player);
                                setChartPopupTab(tabIdx);
                                setChartPopupOpen(true);
                            }}
                        />
                    </ErrorBoundary>
                )}


            </Container>
            {/* Save Prediction Dialog */}
            <Dialog open={saveDialogOpen} onClose={() => setSaveDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
                <DialogTitle sx={{ textAlign: 'center', fontWeight: 'bold', color: '#E65100', bgcolor: '#FFF3E0' }}>
                    🏆 Who will win?
                </DialogTitle>
                <DialogContent sx={{ p: 4, textAlign: 'center' }}>
                    <Typography variant="body1" sx={{ mb: 3, fontWeight: 'medium' }}>
                        You have selected <span style={{ color: '#E65100', fontWeight: 'bold' }}>{selectedPlayerIds.length}</span> Star Players.
                        <br />
                        Assign to a League and select the winning team.
                    </Typography>

                    <Box sx={{ mb: 4, textAlign: 'left' }}>
                        <FormControl fullWidth variant="outlined">
                            <InputLabel id="league-select-label">Assign to League (Optional)</InputLabel>
                            <Select
                                labelId="league-select-label"
                                value={selectedLeagueId}
                                label="Assign to League (Optional)"
                                onChange={(e) => setSelectedLeagueId(e.target.value)}
                                sx={{ borderRadius: '12px' }}
                            >
                                <MenuItem value="">
                                    <em>None (Unassigned)</em>
                                </MenuItem>
                                {leagues.map((league) => (
                                    <MenuItem key={league._id} value={league._id}>
                                        {league.name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Box>

                    <Grid container spacing={2} justifyContent="center">
                        <Grid item xs={6}>
                            <Card
                                sx={{
                                    cursor: 'pointer',
                                    border: predictionWinner === (groups.find(g => g._id === teamA)?.name || 'Team A') ? '3px solid #FF6F00' : '1px solid #ddd',
                                    bgcolor: predictionWinner === (groups.find(g => g._id === teamA)?.name || 'Team A') ? '#FFF3E0' : 'white',
                                    transition: 'all 0.2s',
                                    transform: predictionWinner === (groups.find(g => g._id === teamA)?.name || 'Team A') ? 'scale(1.05)' : 'scale(1)',
                                }}
                                onClick={() => setPredictionWinner(groups.find(g => g._id === teamA)?.name || 'Team A')}
                            >
                                <CardContent sx={{ textAlign: 'center', p: 2 }}>
                                    <Avatar sx={{ width: 56, height: 56, margin: '0 auto', mb: 1, bgcolor: '#FF6F00', fontSize: '1.5rem' }}>A</Avatar>
                                    <Typography variant="h6" fontWeight="bold">{groups.find(g => g._id === teamA)?.name || 'Team A'}</Typography>
                                </CardContent>
                            </Card>
                        </Grid>
                        <Grid item xs={6}>
                            <Card
                                sx={{
                                    cursor: 'pointer',
                                    border: predictionWinner === (groups.find(g => g._id === teamB)?.name || 'Team B') ? '3px solid #FF6F00' : '1px solid #ddd',
                                    bgcolor: predictionWinner === (groups.find(g => g._id === teamB)?.name || 'Team B') ? '#FFF3E0' : 'white',
                                    transition: 'all 0.2s',
                                    transform: predictionWinner === (groups.find(g => g._id === teamB)?.name || 'Team B') ? 'scale(1.05)' : 'scale(1)',
                                }}
                                onClick={() => setPredictionWinner(groups.find(g => g._id === teamB)?.name || 'Team B')}
                            >
                                <CardContent sx={{ textAlign: 'center', p: 2 }}>
                                    <Avatar sx={{ width: 56, height: 56, margin: '0 auto', mb: 1, bgcolor: '#FF6F00', fontSize: '1.5rem' }}>B</Avatar>
                                    <Typography variant="h6" fontWeight="bold">{groups.find(g => g._id === teamB)?.name || 'Team B'}</Typography>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ p: 3, justifyContent: 'center' }}>
                    <Button onClick={() => setSaveDialogOpen(false)} sx={{ color: '#666', mr: 2 }}>Cancel</Button>
                    <Button
                        onClick={handleSavePrediction}
                        variant="contained"
                        color="secondary"
                        size="large"
                        disabled={!predictionWinner || savingPrediction}
                        sx={{ px: 4, borderRadius: '12px' }}
                    >
                        {savingPrediction ? <CircularProgress size={24} color="inherit" /> : "Confirm & Save"}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default UserDashboard;