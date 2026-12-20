from django.urls import path

from . import views

urlpatterns = [
    path('mon-abonnement/', views.mon_abonnement, name='mon_abonnement'),
    path('orange-money/', views.payer_orange_money, name='payer_orange_money'),
    path('admin/plans/', views.AdminPlanListCreateView.as_view(), name='admin_plans'),
    path('admin/plans/<int:pk>/', views.AdminPlanDetailView.as_view(), name='admin_plan_detail'),
    path('admin/paiements/', views.AdminPaiementListView.as_view(), name='admin_paiements'),
]
