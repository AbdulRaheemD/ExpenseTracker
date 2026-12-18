from django.contrib import admin
from django.urls import path
from expenses.views import (
    ExpenseDeleteView,
    ExpenseListCreateView,
    LoginView,
    RegisterView,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/register/", RegisterView.as_view()),
    path("api/auth/login/", LoginView.as_view()),
    path("api/expenses/", ExpenseListCreateView.as_view()),
    path("api/expenses/<int:pk>/", ExpenseDeleteView.as_view()),
]