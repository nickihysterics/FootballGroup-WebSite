from django.shortcuts import get_object_or_404
from django.views.generic import TemplateView

from .models import Player
from .payloads import (
    build_contacts_payload,
    build_home_payload,
    build_matches_payload,
    build_media_payload,
    build_team_payload,
)


class PublicPageView(TemplateView):
    template_name = "pages/site.html"
    page_name = ""
    page_title = "Газпром Футбол"
    payload_builder = None

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        payload = self.payload_builder(self.request) if self.payload_builder else {}
        context.update(
            page_name=self.page_name,
            page_title=self.page_title,
            initial_payload=payload,
        )
        return context


class HomeView(PublicPageView):
    page_name = "home"
    page_title = "Газпром Футбол"
    payload_builder = staticmethod(build_home_payload)


class TeamView(PublicPageView):
    page_name = "team"
    page_title = "Команда | Газпром Футбол"
    payload_builder = staticmethod(build_team_payload)


class MatchListView(PublicPageView):
    page_name = "matches"
    page_title = "Матчи | Газпром Футбол"
    payload_builder = staticmethod(build_matches_payload)


class MediaView(PublicPageView):
    page_name = "media"
    page_title = "Медиа | Газпром Футбол"
    payload_builder = staticmethod(build_media_payload)


class ContactsView(PublicPageView):
    page_name = "contacts"
    page_title = "Контакты | Газпром Футбол"
    payload_builder = staticmethod(build_contacts_payload)


class PlayerView(TeamView):
    def get_context_data(self, **kwargs):
        player = get_object_or_404(Player, slug=kwargs["player_slug"])
        context = super().get_context_data(**kwargs)
        context["player"] = next(
            (item for item in context["initial_payload"]["players"] if item["id"] == player.pk),
            None,
        )
        context["page_title"] = f"{player.full_name_ru or player.full_name} | FootballGroup"
        return context
