FROM eclipse-temurin:11-jdk
WORKDIR /app
COPY src/RestaurantOsServer.java .
RUN javac RestaurantOsServer.java
COPY frontend/ /app/frontend/
EXPOSE 8081
CMD ["java", "RestaurantOsServer", "/app/frontend"]
