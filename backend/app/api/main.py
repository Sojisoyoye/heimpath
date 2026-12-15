from fastapi import APIRouter, Depends

from app.api.feature_flags import require_feature
from app.api.routes import (
    admin,
    articles,
    auth,
    beta_admin,
    calculators,
    contact,
    contracts,
    dashboard,
    documents,
    feedback,
    financing,
    glossary,
    journeys,
    laws,
    leads,
    login,
    market,
    notifications,
    og,
    partners,
    portfolio,
    professionals,
    search,
    subscriptions,
    testimonials,
    translations,
    users,
    utils,
    viewings,
)

api_router = APIRouter()
api_router.include_router(admin.router)
api_router.include_router(beta_admin.router)
api_router.include_router(auth.router)
api_router.include_router(login.router)
api_router.include_router(users.router)
api_router.include_router(utils.router)
api_router.include_router(journeys.router)
api_router.include_router(subscriptions.router)
api_router.include_router(laws.router)
api_router.include_router(translations.router)
api_router.include_router(
    documents.router, dependencies=[Depends(require_feature("documents"))]
)
api_router.include_router(calculators.router)
api_router.include_router(financing.router)
api_router.include_router(dashboard.router)
api_router.include_router(notifications.router)
api_router.include_router(articles.router)
api_router.include_router(search.router)
api_router.include_router(market.router)
api_router.include_router(
    professionals.router, dependencies=[Depends(require_feature("professionals"))]
)
api_router.include_router(
    contracts.router, dependencies=[Depends(require_feature("contract_explainer"))]
)
api_router.include_router(portfolio.router)
api_router.include_router(glossary.router)
api_router.include_router(feedback.router)
api_router.include_router(viewings.router)
api_router.include_router(og.router)
api_router.include_router(partners.router)
api_router.include_router(testimonials.router)
api_router.include_router(leads.router)
api_router.include_router(contact.router)
