"""Envoie un e-mail de test pour vérifier la config SMTP."""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from accounts.mail import brand_context, send_templated_email


class Command(BaseCommand):
    help = "Envoie un e-mail de test (confirmation) à l'adresse indiquée."

    def add_arguments(self, parser):
        parser.add_argument("email", type=str, help="Destinataire du test")

    def handle(self, *args, **options):
        to_email = (options["email"] or "").strip()
        if not to_email:
            raise CommandError("Adresse e-mail requise.")

        brand = brand_context()
        self.stdout.write(f"Backend : {settings.EMAIL_BACKEND}")
        self.stdout.write(f"From    : {settings.DEFAULT_FROM_EMAIL}")
        self.stdout.write(f"Marque  : {brand['app_name']}")
        ok = send_templated_email(
            to_email,
            f"{brand['app_name']} : e-mail de test",
            "email_confirmation",
            {
                "first_name": "Test",
                "code": "123456",
                "ttl_minutes": 30,
            },
            fail_silently=False,
        )
        if not ok:
            raise CommandError("Envoi échoué.")
        self.stdout.write(self.style.SUCCESS(f"E-mail de test envoyé à {to_email}"))
