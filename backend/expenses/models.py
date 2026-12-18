from django.contrib.auth.models import User
from django.db import models

class Expense(models.Model):
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="expenses", null=True, blank=True
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    category = models.CharField(max_length=50)
    split_between = models.PositiveIntegerField(default=1)
    note = models.CharField(max_length=120, blank=True, default="")
    payment_method = models.CharField(max_length=20, default="UPI")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.category} - {self.amount}"