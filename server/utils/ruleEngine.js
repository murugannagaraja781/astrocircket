const {
    SIGNS,
    PLANET_INFO,
    calculateSign,
    calculateNakshatra,
    calculateDignity,
    calculatePlanetaryPositions
} = require("./astroCalculator");

/* ------------------ HELPERS ------------------ */

const getPlanetPosition = (planet, chart) => {
    const pKey = planet;
    const lng = chart.planets[pKey];
    if (lng === undefined) return null;
    const sign = calculateSign(lng);
    const nak = calculateNakshatra(lng);
    return {
        name: planet,
        longitude: lng,
        signId: sign.id,
        signName: sign.name,
        signLord: sign.lord,
        nakshatra: nak.name,
        nakLord: nak.lord,
        pada: nak.pada
    };
};

const getOwnedSigns = (planet) => PLANET_INFO[planet]?.own || [];
const isExalted = (planet, lng) => calculateDignity(planet, lng).english === 'Exalted';
const isOwnSign = (planet, lng) => {
    const d = calculateDignity(planet, lng).english;
    return d === 'Own Sign' || d === 'Mooltrikona';
};
const isDebilitated = (planet, lng) => calculateDignity(planet, lng).english === 'Debilitated';

class RuleContext {
    constructor(playerBirthChart, matchParams) {
        // Calculate Match positions (Default / Bowling)
        const matchData = calculatePlanetaryPositions(
            matchParams.year, matchParams.month, matchParams.day, matchParams.hour, matchParams.minute,
            matchParams.latitude, matchParams.longitude, matchParams.timezone
        );
        this.matchChart = {
            planets: matchData.planets,
            ascendant: matchData.ascendant,
            moon: getPlanetPosition("Moon", { planets: matchData.planets }),
            ascSign: calculateSign(matchData.ascendant)
        };

        this.batting = { score: 0, logs: [], isSpecial: false, matchedLagnas: [], matchedNakshatras: [] };
        this.bowling = { score: 0, logs: [], isSpecial: false, matchedLagnas: [], matchedNakshatras: [] };

        // Handle Dynamic Lagna for Batting/Bowling Phases
        this.matchLagnaSignBowl = this.matchChart.ascSign.name;
        this.matchLagnaLordBowl = this.matchChart.ascSign.lord;

        // Store Dynamic Lagnas from params or default to single
        this.matchLagnas = matchParams.matchLagnas || [
            { lagna: this.matchChart.ascSign.name, lord: this.matchChart.ascSign.lord, isMain: true }
        ];

        // Pre-compute global sequential indices for L# and N# labels
        let lCount = 0;
        let nCount = 0;
        let pLagna = null;
        let pNak = null;
        this.matchLagnas.forEach(slot => {
            if (slot.lagna !== pLagna) {
                lCount++;
                pLagna = slot.lagna;
            }
            const currentNak = slot.nakshatra || slot.star;
            if (currentNak && currentNak !== pNak) {
                nCount++;
                pNak = currentNak;
            }
            slot.lSeq = lCount;
            slot.nSeq = nCount;
        });

        // If specific batting time is provided, calculate separate Lagna (Legacy support, maybe unused if timeline is active)
        if (matchParams.battingHour !== undefined && matchParams.battingMinute !== undefined) {
            // ... existing legacy logic if needed, but let's rely on timeline for new Rule 8
            const batData = calculatePlanetaryPositions(
                matchParams.year, matchParams.month, matchParams.day,
                matchParams.battingHour, matchParams.battingMinute,
                matchParams.latitude, matchParams.longitude, matchParams.timezone
            );
            const batAscSign = calculateSign(batData.ascendant);
            this.matchLagnaSignBat = batAscSign.name;
            this.matchLagnaLordBat = batAscSign.lord;
        } else {
            this.matchLagnaSignBat = this.matchLagnaSignBowl;
            this.matchLagnaLordBat = this.matchLagnaLordBowl;
        }

        // If specific bowling time is provided, override bowling Lagna
        if (matchParams.bowlingHour !== undefined && matchParams.bowlingMinute !== undefined) {
            const bowlData = calculatePlanetaryPositions(
                matchParams.year, matchParams.month, matchParams.day,
                matchParams.bowlingHour, matchParams.bowlingMinute,
                matchParams.latitude, matchParams.longitude, matchParams.timezone
            );
            const bowlAscSign = calculateSign(bowlData.ascendant);
            this.matchLagnaSignBowl = bowlAscSign.name;
            this.matchLagnaLordBowl = bowlAscSign.lord;
        }

        // Normalize Player Planets
        const pMap = {};
        for (const [k, v] of Object.entries(playerBirthChart.planets)) {
            pMap[k] = typeof v === "object" ? v.longitude : v;
            pMap[k.toLowerCase()] = pMap[k];
        }
        this.playerPlanets = pMap;
        this.getP = (name) => getPlanetPosition(name, { planets: pMap });

        // Extracted values for rules
        const pMoon = this.getP("Moon");
        const mMoon = this.matchChart.moon;

        this.playerRasiLord = pMoon.signLord;
        this.playerStarLord = pMoon.nakLord;
        this.playerStar = pMoon.nakshatra;
        this.playerRasi = pMoon.signName;

        this.matchStar = mMoon.nakshatra;
        this.matchRasiLord = mMoon.signLord;
        this.matchStarLord = mMoon.nakLord;

        // Rahu/Ketu Overrides
        const originalMatchStarLord = mMoon.nakLord;
        this.isMatchStarLordRahuKetu = (originalMatchStarLord === 'Rahu' || originalMatchStarLord === 'Ketu');

        if (this.matchStarLord === 'Rahu' || this.matchStarLord === 'Ketu') {
            this.matchStarLord = this.matchRasiLord;
            if (['Magha', 'Magam', 'Ashwini', 'Aswini'].includes(this.matchStar)) this.matchStarLord = 'Mars';
        }
        if (this.playerStarLord === 'Rahu' || this.playerStarLord === 'Ketu') {
            this.playerStarLord = this.playerRasiLord;
        }
        this.originalPlayerStarLord = pMoon.nakLord; // Keep for Rule 11

        // P and M maps (Planet -> SignName) for rule logic compatibility
        this.P = {};
        ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"].forEach(p => {
            const pos = this.getP(p);
            if (pos) this.P[p] = pos.signName;
        });

        this.M = {};
        ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"].forEach(p => {
            const pos = getPlanetPosition(p, { planets: this.matchChart.planets });
            if (pos) this.M[p] = pos.signName;
        });

        this.batting = { score: 0, rules: [], isSpecial: false, status: 'Active' };
        this.bowling = { score: 0, rules: [], isSpecial: false, status: 'Active' };
        this.sureFlopBat = false;
        this.sureFlopBowl = false;
        this.isRule2DirectActive = false;
        this.isZigZagBatting = false;
        this.isDirectBatting = false;
        this.battingLagnaBonusApplied = false;
    }

    addRule(name, score, type = 'both', isSpecial = false, nameTamil = '') {
        const ruleText = `${name} (${score > 0 ? '+' : ''}${score})`;
        const logEntry = { en: ruleText, ta: nameTamil ? `${nameTamil} (${score > 0 ? '+' : ''}${score})` : ruleText };

        if (type === 'both' || type === 'bat') {
            this.batting.score += score;
            this.batting.rules.push(logEntry);
            if (isSpecial) this.batting.isSpecial = true;
        }
        if (type === 'both' || type === 'bowl') {
            this.bowling.score += score;
            this.bowling.rules.push(logEntry);
            if (isSpecial) this.bowling.isSpecial = true;
        }
    }

    applyBonuses(planet, score, type = 'both') {
        const pos = this.playerPlanets[planet.toLowerCase()];
        if (pos !== undefined) {
            if (isExalted(planet, pos)) this.addRule(`${planet} Aatchi/Ucham Bonus`, score, type, false, `${planet} உச்சம்`);
            else if (isOwnSign(planet, pos)) this.addRule(`${planet} Aatchi/Ucham Bonus`, score, type, false, `${planet} ஆட்சி`);
        }
    }

    setSureFlop(name, nameTamil = '', type = 'both') {
        if (type === 'both' || type === 'bat') this.sureFlopBat = true;
        if (type === 'both' || type === 'bowl') this.sureFlopBowl = true;
        this.addRule(name, 0, type, true, nameTamil);
    }
}

/** General Rules Index **/
const GENERAL_RULES = [
    (ctx) => { // Rule 1: Zig-Zag (25 Pts Flat - Top Priority)
        if (ctx.isMatchStarLordRahuKetu) return;
        if (ctx.matchRasiLord === ctx.playerStarLord && ctx.matchStarLord === ctx.playerRasiLord) {
            ctx.isZigZagBatting = true;
            ctx.addRule('BAT Rule 1: Zig-Zag', 25, 'bat', true, 'பேட்டிங் விதி 1: ஜிக்-ஜாக் (25 Pts)');
            ctx.addRule('BOWL Rule 1: Zig-Zag', 25, 'bowl', true, 'பவுலிங் விதி 1: ஜிக்-ஜாக் (25 Pts)');
        }
    },
    (ctx) => { // Rule 2: Direct (10 Pts Batting, Sure Flop Bowling)
        if (ctx.matchRasiLord === ctx.playerRasiLord && ctx.matchStarLord === ctx.playerStarLord) {
            ctx.isRule2DirectActive = true;
            if (!ctx.isZigZagBatting) {
                ctx.isDirectBatting = true;
                ctx.addRule('BAT Rule 2: Direct', 10, 'bat', false, 'பேட்டிங் விதி 2: நேரடி விதி (10 Pts)');
            }
            ctx.setSureFlop('BOWL Rule 2: Same Rasi & Star', 'பவுலிங் விதி 2: ஒரே ராசி & நட்சத்திரம் (Sure Flop)', 'bowl');
        }
    },
    (ctx) => { // Rule 3 & 4: Star vs Conjunction (Priority / Non-Stacking)
        // --- 1. Evaluate Star Candidate ---
        let starBatCandidate = null;
        let starBowlCandidate = null;

        const starMatches = (ctx.matchStarLord === ctx.playerRasiLord || ctx.matchStarLord === ctx.playerStarLord);
        if (starMatches) {
            let bScore = 10;
            const starPos = ctx.playerPlanets[ctx.matchStarLord.toLowerCase()];
            const isStarStrong = starPos !== undefined && (isExalted(ctx.matchStarLord, starPos) || isOwnSign(ctx.matchStarLord, starPos));
            if (isStarStrong) bScore += 5;

            // Lagna match check (evaluated separately)
            const lagnaMatches = ctx.matchLagnas.some(l => l.lord === ctx.playerRasiLord || l.lagna === ctx.P[ctx.matchStarLord]);

            // Check if player Rasi Lord is conjoined with an Aatchi or Ucham planet (+10 Pts)
            let strongConjoined = null;
            const pRasiLordSign = ctx.P[ctx.playerRasiLord];
            if (pRasiLordSign) {
                const ALL_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
                for (const p of ALL_PLANETS) {
                    if (p !== ctx.playerRasiLord && ctx.P[p] === pRasiLordSign) {
                        const pLng = ctx.playerPlanets[p.toLowerCase()];
                        if (pLng !== undefined && (isExalted(p, pLng) || isOwnSign(p, pLng))) {
                            strongConjoined = p;
                            break;
                        }
                    }
                }
            }
            if (strongConjoined) bScore += 10;

            const batRuleName = strongConjoined 
                ? `BAT Rule 3: Star (${strongConjoined})` 
                : 'BAT Rule 3: Star';
            const batRuleNameTamil = strongConjoined 
                ? `பேட்டிங் விதி 3: நட்சத்திர விதி (${strongConjoined} ஆட்சி/உச்சம்)` 
                : 'பேட்டிங் விதி 3: நட்சத்திர விதி';

            starBatCandidate = {
                name: batRuleName,
                nameTamil: batRuleNameTamil,
                score: bScore,
                hasLagna: lagnaMatches
            };

            let bowlScore = 5;
            if (isStarStrong) bowlScore += 5;
            if (strongConjoined) bowlScore += 10;

            const bowlRuleName = strongConjoined 
                ? `BOWL Rule 3: Star (${strongConjoined})` 
                : 'BOWL Rule 3: Star';
            const bowlRuleNameTamil = strongConjoined 
                ? `பவுலிங் விதி 3: நட்சத்திர விதி (${strongConjoined} ஆட்சி/உச்சம்)` 
                : 'பவுலிங் விதி 3: நட்சத்திர விதி';

            starBowlCandidate = {
                name: bowlRuleName,
                nameTamil: bowlRuleNameTamil,
                score: bowlScore
            };
        }

        // --- 2. Evaluate Conjunction Candidate ---
        let conjBatCandidate = null;
        let conjBowlCandidate = null;

        const pRasiLordPos = ctx.P[ctx.playerRasiLord];
        const pStarLordPos = ctx.P[ctx.playerStarLord];
        const mStarLordPos = ctx.P[ctx.matchStarLord];
        const mRasiLordPos = ctx.P[ctx.matchRasiLord];

        const isPlanetStrong = (planet) => {
            if (!planet) return false;
            const pos = ctx.playerPlanets[planet.toLowerCase()];
            if (pos === undefined) return false;
            return isExalted(planet, pos) || isOwnSign(planet, pos);
        };

        if (mStarLordPos) {
            let matchedConjunction = null;
            if (pRasiLordPos && mStarLordPos === pRasiLordPos) {
                matchedConjunction = ctx.playerRasiLord;
            } else if (pStarLordPos && mStarLordPos === pStarLordPos) {
                matchedConjunction = ctx.playerStarLord;
            }

            if (matchedConjunction) {
                let cScore = 5;
                const isStrong = isPlanetStrong(matchedConjunction) || isPlanetStrong(ctx.matchStarLord);
                if (isStrong) cScore += 5; // total 10

                // Lagna match check (evaluated separately)
                const lagnaMatches = ctx.matchLagnas.some(l => l.lagna === mStarLordPos || l.lord === ctx.playerRasiLord);

                conjBatCandidate = {
                    name: `BAT Rule 4: Conjunction (${matchedConjunction})`,
                    nameTamil: `பேட்டிங் விதி 4: சேர்க்கை விதி (${matchedConjunction})`,
                    score: cScore,
                    hasLagna: lagnaMatches
                };

                conjBowlCandidate = {
                    name: `BOWL Rule 4: Conjunction Star (${matchedConjunction})`,
                    nameTamil: `பவுலிங் விதி 4: சேர்க்கை விதி (${matchedConjunction})`,
                    score: isStrong ? 10 : 5
                };
            }
        }

        if (mRasiLordPos && (!conjBowlCandidate || !conjBatCandidate)) {
            let matchedRasiConj = null;
            if (pRasiLordPos && mRasiLordPos === pRasiLordPos) matchedRasiConj = ctx.playerRasiLord;
            else if (pStarLordPos && mRasiLordPos === pStarLordPos) matchedRasiConj = ctx.playerStarLord;

            if (matchedRasiConj) {
                const isStrong = isPlanetStrong(matchedRasiConj) || isPlanetStrong(ctx.matchRasiLord);
                if (!conjBatCandidate) {
                    const lagnaMatches = ctx.matchLagnas.some(l => l.lagna === mRasiLordPos || l.lord === ctx.playerRasiLord);
                    conjBatCandidate = {
                        name: `BAT Rule 4: Conjunction Rasi (${matchedRasiConj})`,
                        nameTamil: `பேட்டிங் விதி 4: மேட்ச் ராசி அதிபதி சேர்க்கை (${matchedRasiConj})`,
                        score: isStrong ? 8 : 4,
                        hasLagna: lagnaMatches
                    };
                }
                if (!conjBowlCandidate) {
                    conjBowlCandidate = {
                        name: `BOWL Rule 4: Conjunction Rasi (${matchedRasiConj})`,
                        nameTamil: `பவுலிங் விதி 4: மேட்ச் ராசி அதிபதி சேர்க்கை (${matchedRasiConj})`,
                        score: isStrong ? 8 : 4
                    };
                }
            }
        }

        // --- 3. Batting: Pick Highest between Star and Conjunction (No Stacking) ---
        if (!ctx.isZigZagBatting && !ctx.isDirectBatting) {
            let winningBatCandidate = null;
            if (starBatCandidate && conjBatCandidate) {
                const starTotal = starBatCandidate.score + (starBatCandidate.hasLagna ? 5 : 0);
                const conjTotal = conjBatCandidate.score + (conjBatCandidate.hasLagna ? 5 : 0);
                winningBatCandidate = conjTotal > starTotal ? conjBatCandidate : starBatCandidate;
            } else {
                winningBatCandidate = starBatCandidate || conjBatCandidate;
            }

            if (winningBatCandidate) {
                ctx.addRule(winningBatCandidate.name, winningBatCandidate.score, 'bat', false, winningBatCandidate.nameTamil);
                if (winningBatCandidate.name.includes('Rule 3')) {
                    ctx.isBatRule3Active = true;
                }
                if (winningBatCandidate.hasLagna) {
                    const rulePrefix = winningBatCandidate.name.includes('Rule 4') ? 'Rule 4' : 'Rule 3';
                    const ruleTamilPrefix = winningBatCandidate.name.includes('Rule 4') ? 'விதி 4' : 'விதி 3';
                    ctx.addRule(`${rulePrefix}: Lagna Match Bonus`, 5, 'bat', false, `${ruleTamilPrefix}: லக்ன பொருத்தம் போனஸ்`);
                    ctx.battingLagnaBonusApplied = true;
                }
            }
        }

        // --- 4. Bowling: Pick Highest between Star and Conjunction (No Stacking) ---
        if (!ctx.isRule2DirectActive && ctx.bowling.score < 25) {
            let winningBowlCandidate = null;
            if (starBowlCandidate && conjBowlCandidate) {
                winningBowlCandidate = conjBowlCandidate.score > starBowlCandidate.score ? conjBowlCandidate : starBowlCandidate;
            } else {
                winningBowlCandidate = starBowlCandidate || conjBowlCandidate;
            }

            if (winningBowlCandidate) {
                ctx.addRule(winningBowlCandidate.name, winningBowlCandidate.score, 'bowl', false, winningBowlCandidate.nameTamil);
            }
        }
    },
    (ctx) => { // Rule 5: Same House
        if (ctx.isMatchStarLordRahuKetu || ctx.isZigZagBatting) return;
        const ownedByMatchStar = getOwnedSigns(ctx.matchStarLord);
        const ownedByMatchRasi = getOwnedSigns(ctx.matchRasiLord);
        const pRasiPos = ctx.getP(ctx.playerRasiLord);
        const pStarPos = ctx.getP(ctx.playerStarLord);
        const pMoonPos = ctx.getP("Moon");

        if (pRasiPos && pStarPos && ownedByMatchStar.includes(pRasiPos.signId) && ownedByMatchStar.includes(pStarPos.signId)) {
            ctx.addRule('Rule 5: Same House (Star Lord)', 10, 'bat', false, 'விதி 5: ஒரே ராசி (நட்சத்திர அதிபதி)');
            ctx.addRule('Rule 5: Same House (Star Lord)', 4, 'bowl', false, 'விதி 5: ஒரே ராசி (நட்சத்திர அதிபதி)');
            if (isExalted(ctx.playerRasiLord, pMoonPos.longitude) || isOwnSign(ctx.playerRasiLord, pMoonPos.longitude)) ctx.addRule('Rule 5: Bonus', 2);
        }
        if (pStarPos && ownedByMatchRasi.includes(pMoonPos.signId) && ownedByMatchRasi.includes(pStarPos.signId)) {
            const isThiruvonamMatch = ['Shravana', 'Thiruvonam', 'திருவோணம்'].includes(ctx.matchStar);
            const isSathayamPlayer = ['Shatabhisha', 'Sathayam', 'சதயம்'].includes(ctx.playerStar);
            const isThiruvonamSathayam = isThiruvonamMatch && isSathayamPlayer;

            if (!ctx.isRule2DirectActive && !isThiruvonamSathayam && !ctx.isBatRule3Active) {
                ctx.setSureFlop('BAT Rule 5: Match Rasi Same House', 'பேட்டிங் விதி 5: மேட்ச் ராசி அதிபதி வீட்டில் ஒரே ராசி (Sure Flop)', 'bat');
            }
            ctx.addRule('BOWL Rule 5: Same House (Rasi Lord)', 6, 'bowl', false, 'பவுலிங் விதி 5: மேட்ச் ராசி அதிபதி வீட்டில் ஒரே ராசி (+6)');
        }
    },
    (ctx) => { // Rule 6: Player Rasi Home (Updated)
        if (ctx.isZigZagBatting) return;
        const prlHouses = getOwnedSigns(ctx.playerRasiLord);
        const pslHouses = getOwnedSigns(ctx.playerStarLord);
        const playerLobby = [...prlHouses, ...pslHouses];

        const mRasiPos = ctx.playerPlanets[ctx.matchRasiLord];
        const mStarPos = ctx.playerPlanets[ctx.matchStarLord];

        if (mRasiPos !== undefined && mStarPos !== undefined) {
            const mRasiSignId = calculateSign(mRasiPos).id;
            const mStarSignId = calculateSign(mStarPos).id;

            if (playerLobby.includes(mRasiSignId) && playerLobby.includes(mStarSignId)) {
                ctx.addRule('BAT Rule 6: Match Lords in Player House', 6, 'bat', false, 'பேட்டிங் விதி 6: ராசி அதிபதி வீடு');
                ctx.addRule('BOWL Rule 6: Match Lords in Player House', 4, 'bowl', false, 'பவுலிங் விதி 6: ராசி அதிபதி வீடு');
                ctx.applyBonuses(ctx.playerRasiLord, 4, 'bat');
            }
        }
    },
    (ctx) => { // Rule 7: Rahu/Ketu
        if (ctx.isZigZagBatting) return;
        if (['Rahu', 'Ketu'].includes(ctx.playerStarLord)) {
            if (getOwnedSigns(ctx.matchStarLord).includes(ctx.getP("Moon").signId)) {
                ctx.addRule('Rule 7: Rahu/Ketu Player', 4, 'both', false, 'விதி 7: ராகு/கேது விதி');
                ctx.applyBonuses(ctx.playerRasiLord, 4);
            }
        }
    },
    (ctx) => { // Rule 8: Lagna (Dynamic)
        if (!ctx.playerRasiLord) return;

        // Iterate through all active Lagnas in the match timeline
        const processedLignasBat = new Set();
        const processedLignasBowl = new Set();

        ctx.matchLagnas.forEach(lagnaObj => {
            const lagnaLord = lagnaObj.lord;
            const lagnaName = lagnaObj.lagna;

            // Batting Lagna Check
            if (lagnaLord === ctx.playerRasiLord) {
                ctx.batting.matchedLagnas.push({ lord: lagnaLord, index: lagnaObj.lSeq || (index + 1) });
            }
            if (lagnaLord === ctx.playerRasiLord && !processedLignasBat.has(lagnaName)) {
                processedLignasBat.add(lagnaName); // Avoid double counting same lagna name if multiple segments
                if (!ctx.isZigZagBatting && !ctx.battingLagnaBonusApplied) {
                    const suffix = ctx.matchLagnas.length > 1 ? ` (${lagnaName})` : '';
                    ctx.addRule(`BAT Rule 8: Lagna${suffix}`, 5, 'bat', false, `பேட்டிங் விதி 8: லக்ன விதி${suffix} (5 Pts)`);

                    const pos = ctx.playerPlanets[ctx.playerRasiLord.toLowerCase()];
                    if (pos !== undefined) {
                        if (isExalted(ctx.playerRasiLord, pos) || isOwnSign(ctx.playerRasiLord, pos)) {
                            ctx.addRule(`BAT Rule 8: Strong Bonus${suffix}`, 5, 'bat', false, `பேட்டிங் விதி 8: ஆட்சி/உச்சம் போனஸ்${suffix} (+5)`);
                        } else if (isDebilitated(ctx.playerRasiLord, pos)) {
                            ctx.addRule(`BAT Rule 8: Neecham Deduction${suffix}`, -2, 'bat', false, `பேட்டிங் விதி 8: நீசம் குறைப்பு${suffix} (-2)`);
                        }
                    }
                }
            }

            // Bowling Lagna Check (Lagna Priority: 5 pts base, 10 pts strong bonus -> total 15 pts)
            if (lagnaLord === ctx.playerRasiLord) {
                ctx.bowling.matchedLagnas.push({ lord: lagnaLord, index: lagnaObj.lSeq || (index + 1) });
            }
            if (lagnaLord === ctx.playerRasiLord && !processedLignasBowl.has(lagnaName)) {
                processedLignasBowl.add(lagnaName);
                const suffix = ctx.matchLagnas.length > 1 ? ` (${lagnaName})` : '';
                ctx.addRule(`BOWL Rule 8: Lagna${suffix}`, 5, 'bowl', false, `பவுலிங் விதி 8: லக்ன விதி${suffix} (5 Pts)`);

                const pos = ctx.playerPlanets[ctx.playerRasiLord.toLowerCase()];
                if (pos !== undefined) {
                    if (isExalted(ctx.playerRasiLord, pos) || isOwnSign(ctx.playerRasiLord, pos)) {
                        ctx.addRule(`BOWL Rule 8: Strong Bonus${suffix}`, 10, 'bowl', false, `பவுலிங் விதி 8: ஆட்சி/உச்சம் போனஸ்${suffix} (+10 Pts)`);
                    } else if (isDebilitated(ctx.playerRasiLord, pos)) {
                        ctx.addRule(`BOWL Rule 8: Neecham Deduction${suffix}`, -2, 'bowl', false, `பவுலிங் விதி 8: நீசம் குறைப்பு${suffix} (-2)`);
                    }
                }

                const planetsInLagna = Object.keys(ctx.P).filter(p => ctx.P[p] === lagnaName);
                if (planetsInLagna.some(p => isExalted(p, ctx.playerPlanets[p.toLowerCase()]) || isOwnSign(p, ctx.playerPlanets[p.toLowerCase()]))) {
                    ctx.addRule(`BOWL Rule 8: Planet Bonus${suffix}`, 4, 'bowl', false, `பவுலிங் விதி 8: லக்ன கிரக போனஸ்${suffix}`);
                }
            }

            // Nakshatra Lord Match Check
            const nakLord = lagnaObj.nakshatraLord;
            if (nakLord && nakLord === ctx.playerRasiLord) {
                ctx.batting.matchedNakshatras.push({ lord: nakLord, index: lagnaObj.nSeq || (index + 1) });
                ctx.bowling.matchedNakshatras.push({ lord: nakLord, index: lagnaObj.nSeq || (index + 1) });
            }
        });
    },
    (ctx) => { // Rule 9: Double Lord Conjunction
        if (ctx.isMatchStarLordRahuKetu) return;
        const mRasiPos = ctx.P[ctx.matchRasiLord];
        const mStarPos = ctx.P[ctx.matchStarLord];
        if (mRasiPos && mStarPos && mRasiPos === mStarPos) {
            const pRasiLordSign = ctx.P["Moon"];
            const pStarLordSign = ctx.P[ctx.playerStarLord];
            if (mRasiPos === pRasiLordSign || mRasiPos === pStarLordSign) {
                ctx.addRule('Rule 9: Double Lord Conjunction', 12, 'both', true, 'விதி 9: மேட்ச் ராசி & நட்சத்திர அதிபதி ஜாதகத்தில் சேர்க்கை (+12)');
            }
        }
    },
    (ctx) => { // Rule 11: Rahu/Ketu Special Placement
        if (['Rahu', 'Ketu'].includes(ctx.originalPlayerStarLord)) {
            const mRasiSigns = getOwnedSigns(ctx.matchRasiLord);
            const mStarSigns = getOwnedSigns(ctx.matchStarLord);

            const pRahu = ctx.getP("Rahu");
            const pKetu = ctx.getP("Ketu");

            if (pRahu && pKetu) {
                const pRahuSignId = pRahu.signId;
                const pKetuSignId = pKetu.signId;

                const condition1 = mRasiSigns.includes(pRahuSignId) && mStarSigns.includes(pKetuSignId);
                const condition2 = mRasiSigns.includes(pKetuSignId) && mStarSigns.includes(pRahuSignId);

                if (condition1 || condition2) {
                    ctx.addRule('Rule 11: Rahu/Ketu Special Placement', 20, 'both', true, 'விதி 11: ராகு/கேது சிறப்பு நிலை (+20)');
                }
            }
        }
    }
];

/** Match Star Specific Rules **/
const NAKSHATRA_RULES = {
    'Ashwini': (ctx) => {
        const mars = ctx.playerPlanets['mars'];
        if (isExalted('Mars', mars)) ctx.addRule('Aswini: Mars Exalted', 8);
        else if (isDebilitated('Mars', mars)) ctx.addRule('Aswini: Mars Debilitated', -12);
        if (ctx.P['Mars'] === ctx.P['Venus']) ctx.addRule('Aswini: Mars + Venus Conjunction', 10);
    },
    'Aswini': (ctx) => NAKSHATRA_RULES['Ashwini'](ctx),
    'Bharani': (ctx) => {
        if (['Venus', 'Mercury'].includes(ctx.playerRasiLord) || ['Venus', 'Mercury'].includes(ctx.playerStarLord)) {
            if (ctx.P['Venus'] === ctx.P['Mercury']) {
                ctx.setSureFlop('Bharani: Venus + Mercury Conjunction', 'பரணி: சுக்கிரன் + புதன் சேர்க்கை', 'bat');
                ctx.addRule('Bharani: Venus + Mercury Conjunction (+12)', 12, 'bowl', true);
            }
        }
    },
    'Rohini': (ctx) => {
        if (isDebilitated('Moon', ctx.playerPlanets['moon'])) ctx.addRule('Rohini: Moon Debilitated', 8);
        if (['Shatabhisha', 'Sathayam'].includes(ctx.playerStar) && ctx.P['Saturn'] === ctx.P['Rahu']) ctx.addRule('Rohini: Sathayam & Saturn+Rahu', 12, 'both', true);
    },
    'Mrigashira': (ctx) => {
        if (ctx.playerRasiLord === 'Mars' || ctx.playerStarLord === 'Mars') {
            ctx.addRule('Mrigashira: Mars Lordship', 6);
            if (isOwnSign('Mars', ctx.playerPlanets['mars']) || isExalted('Mars', ctx.playerPlanets['mars'])) ctx.addRule('Strong Mars', 6);
        }
    },
    'Mrigashirsha': (ctx) => NAKSHATRA_RULES['Mrigashira'](ctx),
    'Ardra': (ctx) => {
        // Mars Rules (Applied to both Batting & Bowling)
        const marsPos = ctx.playerPlanets['mars'];
        if (marsPos !== undefined) {
            if (isDebilitated('Mars', marsPos)) {
                ctx.setSureFlop('Ardra: Mars Neecham', 'திருவாதிரை: செவ்வாய் நீசம்', 'both');
            } else if (isExalted('Mars', marsPos) || isOwnSign('Mars', marsPos)) {
                ctx.addRule('Ardra: Mars Aatchi/Ucham', 10, 'bowl', true, 'திருவாதிரை: செவ்வாய் ஆட்சி/உச்சம்');
                ctx.addRule('Ardra: Mars Aatchi/Ucham', 0, 'bat', false, 'திருவாதிரை: செவ்வாய் ஆட்சி/உச்சம்');
            } else if (ctx.playerRasiLord === 'Mars' || ctx.playerStarLord === 'Mars') {
                ctx.addRule('Ardra: Mars Lord', 4, 'bowl', false, 'திருவாதிரை: செவ்வாய் அதிபதி');
                ctx.addRule('Ardra: Mars Lord', 0, 'bat', false, 'திருவாதிரை: செவ்வாய் அதிபதி');
            }
        }
    },
    'Thiruvathirai': (ctx) => NAKSHATRA_RULES['Ardra'](ctx),
    'Thiruvadhirai': (ctx) => NAKSHATRA_RULES['Ardra'](ctx),
    'Ashlesha': (ctx) => {
        if (['Venus', 'Mercury'].includes(ctx.playerRasiLord) || ['Venus', 'Mercury'].includes(ctx.playerStarLord)) {
            if (ctx.P['Venus'] === ctx.P['Mercury']) {
                ctx.setSureFlop('Ayilyam: Venus + Mercury', 'ஆயில்யம்: சுக்கிரன் + புதன்', 'bat');
                ctx.addRule('Ayilyam: Venus + Mercury', 12, 'bowl', true);
            }
        }
        // Rule 10: Special Spl Rule (Ashlesha Match + Shatabhisha Player)
        if (ctx.playerStar === 'Shatabhisha' || ctx.playerStar === 'Sathayam') {
            if (ctx.playerRasi === 'Aquarius' || ctx.playerRasi === 'Kumbha') {
                ctx.addRule('Rule 10: Spl Rule - Match-Player Combo', 20, 'bat', true, 'விதி 10: சிறப்பு விதி - மேட்ச்-வீரர் கூட்டணி');
                ctx.addRule('Rule 10: Spl Rule - Match-Player Combo', 0, 'bowl', false, 'விதி 10: சிறப்பு விதி - மேட்ச்-வீரர் கூட்டணி');
            }
        }
    },
    'Ayilyam': (ctx) => NAKSHATRA_RULES['Ashlesha'](ctx),
    'Magha': (ctx) => {
        if (ctx.playerRasiLord === 'Mercury' && ctx.playerStarLord === 'Mars') ctx.addRule('Magam: Merc+Mars', 12, 'both', true);
        if (['Shatabhisha', 'Sathayam', 'சதயம்'].includes(ctx.playerStar)) {
            ctx.addRule('Special Rule: Magam Match - Sathayam Player', 20, 'both', true, 'சிறப்பு விதி: மகம் மேட்ச் - சதயம் சிறப்பு வீரர்');
        }
    },
    'Magam': (ctx) => NAKSHATRA_RULES['Magha'](ctx),
    'மகம்': (ctx) => NAKSHATRA_RULES['Magha'](ctx),
    'Purva Phalguni': (ctx) => {
        if (ctx.playerRasiLord === 'Saturn' && ctx.playerStarLord === 'Mars') ctx.addRule('Pooram: Sat+Mars', 12, 'bat', true);
        if (ctx.playerRasiLord === 'Jupiter' && ctx.playerStarLord === 'Mercury') ctx.addRule('Pooram: Jup+Merc', 12, 'bowl', true);
    },
    'Pooram': (ctx) => NAKSHATRA_RULES['Purva Phalguni'](ctx),
    'Uttara Phalguni': (ctx) => {
        if (ctx.matchChart.moon.signId === 6 && ctx.playerRasiLord === 'Saturn' && ctx.playerStarLord === 'Rahu') ctx.addRule('Uthiram: Sat+Rahu', 12, 'both', true);
    },
    'Uthiram': (ctx) => NAKSHATRA_RULES['Uttara Phalguni'](ctx),
    'Chitra': (ctx) => {
        if (ctx.matchChart.moon.signId === 6) {
            if (ctx.playerRasiLord === 'Mercury' && ctx.P['Mercury'] === ctx.P['Sun']) {
                if (ctx.P['Mercury'] === ctx.P['Venus'] && ctx.P['Mercury'] === ctx.P['Jupiter']) ctx.addRule('Chithirai: Sun+Merc+Ven+Jup', 12);
                else if (ctx.P['Mercury'] === ctx.P['Jupiter']) ctx.addRule('Chithirai: Sun+Merc+Jup', 8);
                else ctx.addRule('Chithirai: Sun+Merc', 6);
            }
        } else if (ctx.matchChart.moon.signId === 7) {
            if (ctx.playerRasiLord === 'Moon' && ctx.playerStarLord === 'Saturn') ctx.addRule('Chithirai: Moon+Sat', 12, 'both', true);
        }
    },
    'Chithirai': (ctx) => NAKSHATRA_RULES['Chitra'](ctx),
    'Anuradha': (ctx) => {
        if (ctx.playerRasiLord === 'Jupiter') {
            ctx.addRule('Anusham: Jupiter', 5);
            if (isOwnSign('Jupiter', ctx.playerPlanets['jupiter']) || isExalted('Jupiter', ctx.playerPlanets['jupiter'])) ctx.addRule('Strong Jup', 10);
        }
    },
    'Anusham': (ctx) => NAKSHATRA_RULES['Anuradha'](ctx),
    'Jyeshtha': (ctx) => {
        if (['Venus', 'Mercury'].includes(ctx.playerRasiLord) || ['Venus', 'Mercury'].includes(ctx.playerStarLord)) {
            if (ctx.P['Venus'] === ctx.P['Mercury']) {
                ctx.setSureFlop('Kettai: Venus + Mercury', 'கேட்டை: சுக்கிரன் + புதன்', 'bat');
                ctx.addRule('Kettai: Venus + Mercury', 12, 'bowl', true);
            }
        }
    },
    'Kettai': (ctx) => NAKSHATRA_RULES['Jyeshtha'](ctx),
    'Mula': (ctx) => {
        if (ctx.playerRasiLord === 'Saturn' && ctx.playerStarLord === 'Mars') ctx.addRule('Moolam: Sat+Mars', 12, 'bat', true);
        else if (ctx.playerRasiLord === 'Mars' && ctx.playerStarLord === 'Saturn') ctx.addRule('Moolam: Mars+Sat', 12, 'bowl', true);
        else if (ctx.playerRasiLord === 'Mars') {
            ctx.addRule('Moolam: Mars Bat', 0, 'bat');
            ctx.addRule('Moolam: Mars Bowl', 4, 'bowl', true);
            if (isOwnSign('Mars', ctx.playerPlanets['mars']) || isExalted('Mars', ctx.playerPlanets['mars'])) ctx.addRule('Strong Mars', 6, 'bowl', true);
        }
    },
    'Moolam': (ctx) => NAKSHATRA_RULES['Mula'](ctx),
    'Purva Ashadha': (ctx) => {
        if (['Venus', 'Mercury'].includes(ctx.playerRasiLord) || ['Venus', 'Mercury'].includes(ctx.playerStarLord)) {
            if (ctx.P['Venus'] === ctx.P['Mercury']) {
                ctx.setSureFlop('Pooradam: Venus + Mercury', 'பூராடம்: சுக்கிரன் + புதன்', 'bat');
                ctx.addRule('Pooradam: Venus + Mercury', 12, 'bowl', true);
            }
        }
    },
    'Pooradam': (ctx) => NAKSHATRA_RULES['Purva Ashadha'](ctx),
    'Uttara Ashadha': (ctx) => {
        if (ctx.matchChart.moon.signId === 10 && ctx.playerRasiLord === 'Moon') ctx.addRule('Uthiradam: Moon', 12, 'both', true);
    },
    'Uthiradam': (ctx) => NAKSHATRA_RULES['Uttara Ashadha'](ctx),
    'Shravana': (ctx) => {
        if (ctx.playerRasiLord === 'Mars' && ctx.getP("Mars").signId === 4) ctx.addRule('Thiruvonam: Mars in Cancer', 6, 'bowl');
        if (ctx.playerRasiLord === 'Saturn' && ctx.playerStarLord === 'Rahu') ctx.addRule('Thiruvonam: Sat+Rahu', 12, 'both', true);

        // Special Rule: Thiruvonam Match + Sathayam Player
        if (['Shatabhisha', 'Sathayam', 'சதயம்'].includes(ctx.playerStar)) {
            ctx.addRule('Special Rule: Thiruvonam Match - Sathayam Player', 20, 'both', true, 'சிறப்பு விதி: திருவோணம் மேட்ச் - சதயம் சிறப்பு வீரர்');
        }
    },
    'Thiruvonam': (ctx) => NAKSHATRA_RULES['Shravana'](ctx),
    'திருவோணம்': (ctx) => NAKSHATRA_RULES['Shravana'](ctx),
    'Dhanishta': (ctx) => {
        if (ctx.matchChart.moon.signId === 10 && ctx.playerRasiLord === 'Saturn') ctx.addRule('Avittam: Sat', 4);
    },
    'Avittam': (ctx) => NAKSHATRA_RULES['Dhanishta'](ctx),
    'Shatabhisha': (ctx) => {
        const moon = ctx.getP("Moon");
        if (ctx.P['Moon'] === ctx.P['Jupiter'] && moon.signId === 4) ctx.setSureFlop('Sathayam: Moon+Jup in Cancer');
        else if (ctx.playerRasiLord === 'Moon') ctx.addRule('Sathayam: Moon Lord', 12, 'both', true);
    },
    'Sathayam': (ctx) => NAKSHATRA_RULES['Shatabhisha'](ctx)
};

const evaluatePrediction = (playerBirthChart, matchParams) => {
    const ctx = new RuleContext(playerBirthChart, matchParams);
    GENERAL_RULES.forEach(rule => rule(ctx));
    const nakRule = NAKSHATRA_RULES[ctx.matchStar];
    if (nakRule) nakRule(ctx);


    // Max Points Cap: 25 points maximum per customer requirement
    if (ctx.batting.score > 25) ctx.batting.score = 25;
    if (ctx.bowling.score > 25) ctx.bowling.score = 25;

    if (ctx.sureFlopBat) { ctx.batting.score = 0; ctx.batting.status = "SURE FLOP"; }
    if (ctx.sureFlopBowl) { ctx.bowling.score = 0; ctx.bowling.status = "SURE FLOP"; }

    return {
        batting: ctx.batting,
        bowling: ctx.bowling,
        netScore: ctx.batting.score + ctx.bowling.score,
        matchStar: ctx.matchStar,
        matchStarLord: ctx.matchStarLord,
        matchRasiLord: ctx.matchRasiLord,
        isMatchStarLordRahuKetu: ctx.isMatchStarLordRahuKetu
    };
};

module.exports = { evaluatePrediction };
