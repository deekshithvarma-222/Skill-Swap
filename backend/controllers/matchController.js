const Listing = require('../../database/models/Listing');

function isModeCompatible(offerMode, requestMode) {
  if (!offerMode || !requestMode) return false;
  return offerMode === requestMode || offerMode === 'both' || requestMode === 'both';
}

/**
 * GET /api/matches
 * Ranking score:
 *  +1.0  skill match (candidate offers a skill the current user requests)
 *  +2.0  reciprocal swap (candidate also requests a skill the current user offers)
 *  +0.5  mode match (online/offline/both compatibility)
 *  +averageRating / 5
 * Sorted descending by total score.
 */
const getMatches = async (req, res, next) => {
  try {
    const myListings = await Listing.find({
      user: req.user._id,
      isActive: true,
    }).populate('skill', 'name category');

    const myRequests = myListings.filter((l) => l.type === 'request' && l.skill);
    const myOffers = myListings.filter((l) => l.type === 'offer' && l.skill);

    if (myRequests.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'Post at least one skill request listing to discover ranked matches',
        data: { matches: [] },
      });
    }

    const myRequestBySkillId = new Map();
    for (const reqListing of myRequests) {
      myRequestBySkillId.set(reqListing.skill._id.toString(), reqListing);
    }

    const myOfferBySkillId = new Map();
    for (const offerListing of myOffers) {
      myOfferBySkillId.set(offerListing.skill._id.toString(), offerListing);
    }

    const otherListings = await Listing.find({
      user: { $ne: req.user._id },
      isActive: true,
    })
      .populate('user', 'name email department year averageRating ratingCount isActive')
      .populate('skill', 'name category');

    const activeOtherListings = otherListings.filter(
      (l) => l.user && l.user.isActive && l.skill
    );

    // Index other users' requests for quick reciprocal swap lookup
    const otherRequestsByUserId = new Map();
    for (const listing of activeOtherListings) {
      if (listing.type !== 'request') continue;
      const uid = listing.user._id.toString();
      if (!otherRequestsByUserId.has(uid)) {
        otherRequestsByUserId.set(uid, []);
      }
      otherRequestsByUserId.get(uid).push(listing);
    }

    const matches = [];

    for (const offer of activeOtherListings) {
      if (offer.type !== 'offer') continue;

      const offeredSkillId = offer.skill._id.toString();
      const myMatchingRequest = myRequestBySkillId.get(offeredSkillId);
      if (!myMatchingRequest) continue;

      const skillMatch = 1;

      // Check reciprocal swap: does this teacher request any skill the current user offers?
      const candidateRequests = otherRequestsByUserId.get(offer.user._id.toString()) || [];
      const reciprocalSkills = candidateRequests
        .filter((r) => myOfferBySkillId.has(r.skill._id.toString()))
        .map((r) => ({
          skillId: r.skill._id,
          name: r.skill.name,
          category: r.skill.category,
        }));

      const reciprocalSwap = reciprocalSkills.length > 0 ? 2 : 0;
      const modeMatch = isModeCompatible(offer.mode, myMatchingRequest.mode) ? 0.5 : 0;
      const ratingBonus = Number(((offer.user.averageRating || 0) / 5).toFixed(4));
      const score = Number((skillMatch + reciprocalSwap + modeMatch + ratingBonus).toFixed(2));

      matches.push({
        score,
        scoreBreakdown: {
          skillMatch,
          reciprocalSwap,
          modeMatch,
          ratingBonus,
        },
        isReciprocal: reciprocalSwap > 0,
        reciprocalSkills,
        offer,
        myRequest: {
          _id: myMatchingRequest._id,
          skill: myMatchingRequest.skill,
          level: myMatchingRequest.level,
          mode: myMatchingRequest.mode,
        },
      });
    }

    matches.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.offer.user.averageRating || 0) - (a.offer.user.averageRating || 0);
    });

    res.status(200).json({
      success: true,
      message: `Found ${matches.length} ranked skill match(es)`,
      data: { matches },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMatches };
