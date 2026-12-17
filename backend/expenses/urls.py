from django.urls import path
from .views import ExpenseListCreate, ExpenseDelete

urlpatterns = [
    path("expenses/", ExpenseListCreate.as_view()),
    path("expenses/<int:pk>/", ExpenseDelete.as_view()),
]